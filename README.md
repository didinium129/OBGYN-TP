# Duty Textpass

[Open ER](https://didinium129.github.io/OBGYN-TP/#er) · [Open Ward](https://didinium129.github.io/OBGYN-TP/#ward)

The public page keeps both forms mounted while switching tabs. Local entries disappear when the page closes or reloads. The private cloud link opens the corresponding authenticated workspace separately. Choose it before typing to use cross-device drafts. No entries are copied between modes.

Edit the forms in duty-textpass/. Run `node build.mjs` to generate dist. Only the public shell, forms, manifest, icons and service worker retirement script are packaged. The private worker requires separate authenticated hosting. Never commit records or credentials.
