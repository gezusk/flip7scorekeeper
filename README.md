# Scorebook for Flip 7

Open it at https://flip7.ezellpc.com

An unofficial scorekeeper for Flip 7 and Flip 7: With a Vengeance, including Brutal Mode. It keeps a list of players, a history of games and stats for everyone, and has the rules built in. It isn't connected with the makers of Flip 7.

Everything stays on your device. There are no accounts, no tracking and no server. Use **Backup** to keep a copy or move to another phone.

## Install it

- **Android:** open the site in Chrome and tap **Install** on the home page.
- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**. Do this before adding players, because the installed app keeps its own list.

## Work on it

It is plain HTML, CSS and JavaScript, with no build step. Node 22 or later is only needed for the tests.

    npm install
    npx playwright install chromium webkit
    node tools/serve.mjs        # http://localhost:8178
    npm test                    # scoring, saving, stats and rules
    npm run test:e2e            # the screens, in Chromium and WebKit
    node tools/stamp.mjs        # after any change, before publishing

`tools/stamp.mjs` updates the offline file list and version, which is how installed copies find out about an update. The tests fail if it was forgotten.

The font is Gabarito, under the SIL Open Font License (`fonts/OFL.txt`).
