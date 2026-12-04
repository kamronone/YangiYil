# Capsule key recovery and release gate

Status on 2026-12-04: Preview has a sensitive CAPSULE_ENCRYPTION_KEY. The isolated Preview database contained zero capsules at inspection. No independent recovery copy has been verified. The key was not replaced or exported. Production configuration and data were not modified.

Vercel Secret (previously Sensitive) values cannot be read back from the dashboard/API. Do not add a debugging endpoint, log the key, commit it, copy it into Neon, or change the variable to readable Config. A second variable in the same deployment account is not an independent backup.

## Provisioning a recoverable key
1. Choose a private, independently recoverable password manager or dedicated secret vault controlled by the project owner. Use MFA and retain account recovery access.
2. On a trusted device, generate a fresh canonical Fernet key using cryptography. Save it in the vault BEFORE installing the identical value in Vercel as a Secret. Use separate keys and vault entries for Preview and Production. Do not paste keys into chats, issue trackers or source control.
3. Existing Preview key replacement requires owner approval and a fresh zero-capsule check with writes paused. Never rotate a non-empty environment without a reviewed migration, old key and rollback plan. Do not assume an old deployment is a backup. Environment changes require redeployment.
4. Retrieve the two copies on the trusted device and run python -m backend.capsule_recovery. Prompts are hidden; output is pass/fail only. The tool does not contact a database or verify which secret is installed in a deployed service. Check deployed configuration with an authorized synthetic capsule test.
5. Record the vault entry label, environment, verification date and key custodian (never the key) in the private release checklist. Production remains blocked until its separate key and recovery process are verified.

## Recovery
Restore the original environment-specific key from the vault as a Vercel Secret, redeploy, and verify decryption of a known synthetic encrypted capsule from the affected environment. Never use a newly generated key to recover existing ciphertext. Do not delete old keys until every required ciphertext has been migrated and recovery tested. A database backup alone cannot recover Fernet-encrypted content.

Fernet is server-side authenticated encryption, not E2EE. Key loss makes ciphertext inaccessible. Rotation also affects legacy import identifiers, which are HMAC-derived using the current key; migration must preserve deduplication. The offline recovery checker is not included in the web routes and does not export deployed secrets.

Reference: https://vercel.com/docs/environment-variables/sensitive-environment-variables
