# Telegram API 10.5 integration

Private-chat widgets: tree, local quiz, countdown, gift card; native photo quiz. No user answers or shared ranking are sent from local widgets.
Telegram production does not support forwarding/group/inline HTML widgets as of 2026-12-05. Existing friend links and prepared invitations remain the fallback.
Rich broadcasts preserve scheduling, recipient permissions, idempotency and uncertain-delivery handling. Migration 100 is additive. No paid broadcasts.
LivePhoto requires valid bot-specific Telegram video and photo file IDs (video <=10 seconds and <=10 MB). Set YANGIYIL_LIVE_VIDEO_FILE_ID and YANGIYIL_LIVE_PHOTO_FILE_ID only after a real verified upload to the bot. Emoji Status requires valid custom emoji IDs in YANGIYIL_HOLIDAY_EMOJI_IDS. The interface hides unconfigured features, validates emoji through getCustomEmojiStickers, and invokes Telegram's native confirmation dialog. No automatic status changes.
Story sharing prepares an owner-only signed card URL and opens the native story editor on a second tap; publication remains user's decision.
Serverless lab lives under experiments/telegram-serverless and must use a separate test bot.
No real Telegram messages should be sent during CI.

LivePhoto supports bundled H.264 video and JPEG as a multipart upload, with configured file IDs as an optional optimization. Public festive sticker sets are resolved through getStickerSet if no explicit emoji IDs are configured. The API caches only public sticker metadata, never user data.

Compatibility diagnostics use read-only getMe and validate local widget/media preparation. They do not prove client rendering or delivery. The Serverless lab wraps the documented callback-based Serverless.call in a Promise with a timeout.
