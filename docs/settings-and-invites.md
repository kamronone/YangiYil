# 0.7.0
Local settings (UZ/RU/EN, dark/light/system, snow toggle), six derived local milestones, web-share and clipboard invitation links. Invitations are placed in URL fragments, removed from the address bar at app startup, and require explicit authenticated join. They are not auto-redeemed. Sharing a link discloses the token to the intended recipient. Cloud sign-in still requires a configured Telegram Mini App. A normal browser opened from a shared link cannot authenticate until passkey or a Telegram entry flow is configured.

Passkey is deferred: implement WebAuthn with a reviewed server library, origin and RP ID configured for the actual deployment, short-lived single-use challenges, verified user presence and verification, credential management and recovery. Do not treat browser biometrics as server authentication without verification.

Build, tests and browser verification remain pending. No production changes.
