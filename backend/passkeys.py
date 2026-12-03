import json
import os
import secrets
from datetime import datetime,timedelta,timezone
from uuid import UUID
from urllib.parse import urlsplit
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel
from webauthn import generate_registration_options,generate_authentication_options,verify_registration_response,verify_authentication_response,options_to_json,base64url_to_bytes
from webauthn.helpers.structs import AuthenticatorSelectionCriteria,ResidentKeyRequirement,UserVerificationRequirement,PublicKeyCredentialDescriptor
from webauthn.helpers.exceptions import WebAuthnException
from backend.auth import current_user,recent_user,bearer,digest
from backend.security import auth_budget
from backend.db import connection

router=APIRouter(prefix="/api/auth/passkeys")

def config():
    origin=os.environ.get("WEBAUTHN_ORIGIN","")
    rp=os.environ.get("WEBAUTHN_RP_ID","")
    url=urlsplit(origin)
    if not rp or not url.hostname or url.hostname!=rp or url.username or url.password or url.path or url.query or url.fragment or (url.scheme!="https" and not (url.scheme=="http" and rp=="localhost")):
        raise HTTPException(503,"Passkey origin not configured")
    return rp,origin

class Proof(BaseModel):
    challenge_id: UUID
    credential: dict

def issue(conn,options,purpose,user=None,session_hash=None):
    row=conn.execute("INSERT INTO passkey_challenges(challenge,purpose,user_id,session_hash) VALUES (%s,%s,%s,%s) RETURNING id",(options.challenge,purpose,user,session_hash)).fetchone()
    conn.commit()
    return {"challenge_id":row["id"],"options":json.loads(options_to_json(options))}

def consume(conn,proof,purpose,user=None,session_hash=None):
    row=conn.execute("DELETE FROM passkey_challenges WHERE id=%s AND purpose=%s AND user_id IS NOT DISTINCT FROM %s::uuid AND session_hash IS NOT DISTINCT FROM %s::char(64) AND expires_at>now() RETURNING challenge",(proof.challenge_id,purpose,user,session_hash)).fetchone()
    conn.commit()
    if row is None:
        raise HTTPException(400,"Challenge expired or used")
    return bytes(row["challenge"])

@router.post("/register/options",dependencies=[Depends(auth_budget)])
def register_options(user=Depends(recent_user),credentials=Depends(bearer),conn=Depends(connection)):
    rp,_=config()
    rows=conn.execute("SELECT credential_id FROM passkeys WHERE user_id=%s",(user,)).fetchall()
    if len(rows)>=10:
        raise HTTPException(409,"Passkey limit")
    options=generate_registration_options(rp_id=rp,rp_name="YangiYil",user_id=user.bytes,user_name=str(user),user_display_name="YangiYil",timeout=120000,authenticator_selection=AuthenticatorSelectionCriteria(resident_key=ResidentKeyRequirement.REQUIRED,user_verification=UserVerificationRequirement.REQUIRED),exclude_credentials=[PublicKeyCredentialDescriptor(id=bytes(r["credential_id"])) for r in rows])
    return issue(conn,options,"register",user,digest(credentials.credentials))

@router.post("/register/verify",dependencies=[Depends(auth_budget)])
def register_verify(proof:Proof,user=Depends(recent_user),credentials=Depends(bearer),conn=Depends(connection)):
    rp,origin=config()
    challenge=consume(conn,proof,"register",user,digest(credentials.credentials))
    try:
        result=verify_registration_response(credential=proof.credential,expected_challenge=challenge,expected_rp_id=rp,expected_origin=origin,require_user_verification=True)
    except (WebAuthnException,ValueError,TypeError,KeyError):
        raise HTTPException(400,"Invalid registration") from None
    conn.execute("SELECT id FROM users WHERE id=%s FOR UPDATE",(user,))
    count=conn.execute("SELECT count(*) AS n FROM passkeys WHERE user_id=%s",(user,)).fetchone()["n"]
    if count>=10:
        raise HTTPException(409,"Passkey limit")
    row=conn.execute("INSERT INTO passkeys(credential_id,user_id,public_key,sign_count) VALUES (%s,%s,%s,%s) ON CONFLICT DO NOTHING RETURNING credential_id",(result.credential_id,user,result.credential_public_key,result.sign_count)).fetchone()
    if row is None:
        raise HTTPException(409,"Passkey already registered")
    conn.commit()
    return {"registered":True}

@router.post("/login/options",dependencies=[Depends(auth_budget)])
def login_options(conn=Depends(connection)):
    rp,_=config()
    options=generate_authentication_options(rp_id=rp,timeout=120000,user_verification=UserVerificationRequirement.REQUIRED)
    return issue(conn,options,"login")

@router.post("/login/verify",dependencies=[Depends(auth_budget)])
def login_verify(proof:Proof,conn=Depends(connection)):
    rp,origin=config()
    challenge=consume(conn,proof,"login")
    try:
        credential_id=base64url_to_bytes(proof.credential["rawId"])
        handle=base64url_to_bytes(proof.credential["response"]["userHandle"])
        if len(handle)!=16 or not 1<=len(credential_id)<=1024:
            raise ValueError()
    except (WebAuthnException,ValueError,TypeError,KeyError):
        raise HTTPException(401,"Invalid passkey") from None
    row=conn.execute("SELECT user_id,public_key,sign_count FROM passkeys WHERE credential_id=%s FOR UPDATE",(credential_id,)).fetchone()
    if row is None or row["user_id"].bytes!=handle:
        raise HTTPException(401,"Invalid passkey")
    try:
        result=verify_authentication_response(credential=proof.credential,expected_challenge=challenge,expected_rp_id=rp,expected_origin=origin,credential_public_key=bytes(row["public_key"]),credential_current_sign_count=row["sign_count"],require_user_verification=True)
    except (WebAuthnException,ValueError,TypeError,KeyError):
        raise HTTPException(401,"Invalid passkey") from None
    conn.execute("UPDATE passkeys SET sign_count=%s,last_used_at=now() WHERE credential_id=%s",(result.new_sign_count,credential_id))
    token=secrets.token_urlsafe(32)
    expires=datetime.now(timezone.utc)+timedelta(hours=12)
    conn.execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (%s,%s,%s)",(digest(token),row["user_id"],expires))
    conn.commit()
    return {"access_token":token,"token_type":"bearer","expires_at":expires}

@router.get("")
def list_keys(user=Depends(current_user),conn=Depends(connection)):
    return conn.execute("SELECT encode(credential_id,'hex') AS id,created_at,last_used_at FROM passkeys WHERE user_id=%s ORDER BY created_at DESC",(user,)).fetchall()

@router.delete("/{key_id}",status_code=204)
def revoke_key(key_id:str,user=Depends(recent_user),conn=Depends(connection)):
    try:
        if not 2<=len(key_id)<=2048: raise ValueError()
        key=bytes.fromhex(key_id)
    except ValueError:
        raise HTTPException(404,"Not found") from None
    if not conn.execute("DELETE FROM passkeys WHERE credential_id=%s AND user_id=%s",(key,user)).rowcount:
        raise HTTPException(404,"Not found")
    conn.commit()
