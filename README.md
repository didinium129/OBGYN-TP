# OB Ward Templates

A static browser workspace for common OB-GYN rotation handoffs, monitoring sheets, and calculations. It includes ER Endorsement with TEXTPASS, IE updates, and wheeling-in notices, plus Transfer Update, NICU Endorsement and Baby Watch, CTG / NST Tracking, a standalone NST & CTG Interpreter, Postpartum Monitoring, TEXTPASS, Radiology Pre-read, OB Wheels, and an IV Flow Rate Calculator with a drip counter.

Open the [GitHub Pages site](https://didinium129.github.io/OBGYN-TP/) or build and serve the app for local development.

```sh
node build.mjs
python3 -m http.server 3000 --directory dist
```

The build uses Node.js with no package dependencies and fingerprints the offline app files. Each tool has a shareable link from the overview. Worksheet entries and loaded recordings stay in the current page. Copy outputs only to your institution’s approved systems.

To use the ward tools offline, add the site to your phone’s Home Screen while online, then open the icon and check **Offline access** for **Offline ready**. Offline storage holds the app files for this browser or Home Screen installation.

- `index.html` holds the app shell.
- `styles.css` contains the responsive layouts and component styling.
- `app.mjs` renders navigation, forms, previews, and interactions.
- `tools.mjs` defines the tool fields, message templates, and calculation logic.
- `nst.mjs` holds the BVADC worksheet, ACOG NST and FIGO intrapartum checks, and TEXTPASS formatting.
- `trace.mjs` plots synchronized FHR and TOCO recordings from `seconds,fhr_bpm,toco` CSV files or synthetic practice data.

The interpreter applies criteria to reviewed manual observations. CSV files stay in the current tab, and contraction marks show approximate timing. Run `node --test tests/nst.test.mjs` to check rule boundaries and CSV validation.

Calculations and message templates support supervised workflow. Confirm charted dating, prescribed infusion rates, and tubing factors using your local clinical process.
