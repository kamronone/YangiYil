# Image audit 3.0.3
Measured 14 referenced assets at develop commit cec15780bf54a0c159adf0aaa0783ba8910a91e8 via GitHub blob byte lengths. Total 487518 bytes; excludes unlisted public resources and ornament SVGs. Sizes (bytes):

- section-illustrations.png: 98343
- wish-tree-empty.webp: 82028
- wish-tree.webp: 49794
- holiday-cutouts.webp: 48920
- holiday-cards.webp: 46272
- friends-options-set-c.png: 29390
- mascots.webp: 28252
- friends-options-set-a.png: 28205
- friends-options-set-b.png: 25246
- holiday-icons.webp: 20640
- wish-header.webp: 12096
- friends-time-options.png: 7950
- icon-192.png: 7186
- settings-cutout.webp: 3196

The build now runs a dependency-free Node lossless PNG optimization on dist after Vite. It validates CRCs, preserves all non-IDAT chunks, compares inflated data before replacement, skips APNG and keeps originals if not smaller. Source images and WebP files remain unchanged. Use npm run audit:images for all public image sizes and npm run test:images for synthetic regression checks. Run npm run build to measure real output savings; actual image re-encoding/production size not yet verified. No deployment or DB changes.
