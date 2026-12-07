# Links Mate — installable app

Everything here is static files. Host the folder anywhere with HTTPS (GitHub Pages is free), then open the link on your phone and add it to your home screen.

## Put it online with GitHub Pages
1. On github.com create a new repository (e.g. `round-scorer`), public.
2. Upload every file in this folder, keeping the `icons` folder (Add file > Upload files).
3. Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)` > Save.
4. After a minute your app is at `https://<your-username>.github.io/round-scorer/`.

## Install on your phone
- iPhone (Safari): open the link > Share > Add to Home Screen.
- Android (Chrome): open the link > menu > Install app (or Add to Home screen).

It then opens full screen with its own icon and works with no signal. Rounds are saved on that phone.

## Updating
Replace `index.html`, then change `VERSION` in `sw.js` (e.g. `round-scorer-v2`) so phones pick up the new copy.

## Live sharing (rounds and tournaments)
This copy already knows your database (`round-scorer-default-rtdb`) and finds its address automatically, so nobody needs to paste anything. The one thing you must do is publish the rules in step 3 below, otherwise sharing will not work. (If you ever move to a different database, edit `DEFAULT_BACKENDS` in `index.html`.)

Inside Claude, sharing works automatically. In the installed app it needs a free Firebase Realtime Database, set up once:

1. Go to console.firebase.google.com, sign in with a Google account and choose **Create a project** (any name, you can turn Google Analytics off).
2. In the project, open **Build > Realtime Database > Create Database**. Pick a location near you and start in **locked mode**.
3. Open the **Rules** tab, replace everything with the text below, and press **Publish**:

```
{
  "rules": {
    "rounds":      { "$code": { ".read": true, ".write": true } },
    "tournaments": { "$code": { ".read": true, ".write": true } },
    "courses": { "$code": { ".read": true, ".write": true } }
  }
}
```

4. Back on the **Data** tab, copy the address at the top. It looks like `https://your-project-default-rtdb.firebaseio.com`.
5. In the app, open Settings (the cog at the top) and paste it under Live sharing (or Tournaments > Join a live tournament), paste the address and press Save. Do this once on each phone, or send the address to whoever maintains the app and have it built in so nobody needs to paste it.

### Locking the database down (do this before a public release)

The rules above are open: anyone who knows a code can change that round, tournament or course. For a public release, switch to sign-in with anonymous accounts. Nobody has to create an account; each phone quietly gets its own private id, and the rules then let only a round's host end it, only a tournament's host change it, and only a course's owner edit or stop sharing it. Anyone with the code can still watch a round and enter scores.

1. In the Firebase console open **Build > Authentication > Get started > Sign-in method**, choose **Anonymous** and switch it on.
2. Open **Project settings (cog) > General** and copy the **Web API key**.
3. In `index.html` put it between the quotes in `var FB_API_KEY = '';`, bump `VERSION` in `sw.js`, and upload the files to your site.
4. Only after phones are running that version, open **Realtime Database > Rules** and publish the contents of `firebase/rules-locked.json`. (Keep `firebase/rules-open.json` to go back if something goes wrong.)
5. In the Google Cloud console (APIs & Services > Credentials) open the key and restrict it: under *Application restrictions* choose **Websites** and add your site's address, and under *API restrictions* allow only **Identity Toolkit API** and **Token Service API**.

Things to know: rounds, tournaments and shared courses created before you lock the rules still show for reading, but cannot be changed by their old creators, so finish or restart them first. Tournaments become watch-only for everyone except the host; to let any signed-in person enter results, remove the `.write` line from `tournaments` and use `"auth != null"` instead. The free Firebase plan has limits on connections, storage and downloads, so check the current figures against how many people will use the app, and move to the pay-as-you-go plan if you outgrow it. This stops casual tampering, but the API key is public by nature, so it is not a defence against a determined attacker.

How it works: someone presses Start a live round (or Start sharing on a tournament) and gets a 6-character code. Everyone else enters that code and sees every score as it is entered. Anyone with the code can enter scores. The rules above let people read and write only by knowing a code; nobody can list the rounds in your database, so keep the codes among your group.

To build the address in for everyone, put it between the quotes in `var DEFAULT_BACKEND = '';` inside `index.html` and bump `VERSION` in `sw.js`.

## Handicaps

Players can be entered with a Handicap Index. The app converts it to a course handicap using the course rating and slope (index x slope / 113 + (rating - par)), then applies the allowance percentage you choose. The four Stowmarket tees have their ratings built in; for other courses add the rating and slope in the course editor. Typing a handicap directly turns the calculation off for that player.

## Shared courses

A course can be shared by code from the course editor, and people it is shared with can send suggested stroke index fixes. This needs the `courses` entry in the Firebase rules above (add it, then press Publish in the Rules tab).

## Finding courses near you

The "Find courses near me" button uses GolfCourseAPI (api.golfcourseapi.com) for the course data and OpenStreetMap's Nominatim to turn your location or a typed town into a place name. The app asks once for either of these, and keeps it only on that device.

**Option 1: your own key, no setup.** Paste your GolfCourseAPI key. This is quickest, but the key is stored on the phone and the API may refuse requests that come straight from a web page (a browser restriction called CORS). If you see "Could not reach the course service" with a working connection, use Option 2.

**Option 2: a proxy (recommended).** The key stays on a server and never goes in the app.
1. Free account at cloudflare.com, then Workers & Pages, Create, Worker.
2. Paste in the contents of `worker/golf-proxy.mjs` and Deploy.
3. In the Worker's Settings, Variables and Secrets, add a **secret** named `GOLF_API_KEY` with your key.
4. Copy the Worker address (https://something.workers.dev) and paste it into the app when asked. To build it into the app for everyone, put it in `GC_DEFAULT_PROXY` near the top of the course-lookup code in index.html.

**Protecting the Worker (already built into the current golf-proxy.mjs):** it only answers requests from links-mate.com (and www), limits each phone to 30 fresh lookups a minute, and stops at 1500 fresh lookups a day so your GolfCourseAPI quota can't be drained. Repeat searches come from cache and don't count. Optional text variables in the Worker's settings: `EXTRA_ORIGINS` (comma separated addresses allowed for testing, e.g. your old github.io address during the switch), `PER_IP_LIMIT`, `DAILY_CAP`. Also set a usage alert: Cloudflare dashboard, Notifications, add a Workers usage notification; and in the Firebase console, Usage and billing, check the project is on the free Spark plan so it can never be charged.

Check GolfCourseAPI's terms before releasing publicly, and consider regenerating your key if it has been shared.

## Recent courses

The course list on the Setup tab only holds courses you have added or played, newest first. A new install starts with just a sample course for trying the app. Add courses with Find courses near me, a shared code, or Add a course. Clear recent courses empties the list after asking. A built-in course you were already playing is kept as one of your courses so your rounds are not affected.

## Backup and restore

Settings (the cog at the top): Save backup file (or Copy backup text) writes your courses, current round and tournaments to a file. Restore, including on a new phone, replaces what is on that phone after a confirmation. Live shared rounds are not restored (join again with the code), and the course-lookup key is deliberately left out of backups.

## Eclectic tournaments

Tournaments > League > Eclectic. Hole-by-hole scores are entered per round (or filled from the Single round screen by matching player names). The table builds each player's best card from all rounds: gross, net or stableford.

## Combined matchplay

In pairs mode, choose **Combined matchplay** for a two-team match decided hole by hole on combined stableford points (both partners added together, full handicaps). The match status shows on the round screen and card, and the match closes out early when it cannot be caught.

Other formats: **Par / Bogey** (each hole a mini match against par or bogey on your net score, +1/0/-1), **Nassau** (front nine, back nine and overall matches between two players, no presses), and the team-ball games **Scramble, Foursomes and Greensomes** (one score per team each hole, team handicap worked out for you, scored by net strokes or stableford points).

## Round history and saved players

Result tab > Save round to history keeps a round (rounds with nine or more holes scored are also saved when you press Clear scores). The History button at the top shows averages, best round, a last-ten trend and each saved scorecard. Players you score with are remembered, with their handicap, for one-tap adding on Setup; manage them in Settings. Both are stored on the phone and are part of Backup and restore.

## Sharing a scorecard

Result tab (or a round in History) > Share scorecard: send the scores as text (Share or Copy), make a scorecard picture to share or save, and use the score entry sheet to type your hole-by-hole gross scores into England Golf's MyEG app. England Golf offers no way to upload scores from another app, so entry stays manual.

Optional **putts, fairways and greens**: turn it on in Setup > Extra stats. Putts and fairway buttons appear under each score; greens in regulation are worked out from score and putts. Totals show on the Result tab and stay on the phone.

**New round, step by step**: the Setup tab has a *New round, step by step* button that walks through Course, Players and Format one screen at a time and ends with Start round (any scores on screen are saved to History and cleared first). A brand-new install opens this way; *Skip to the full setup screen* goes back to the single page.

**Install button**: on Setup (and in Settings) a box offers *Install app* on Android Chrome, or step-by-step *Add to Home Screen* instructions on iPhone. It hides itself once the app is installed or if you press *Not now*.

**Privacy policy**: `privacy.html` is included and linked from Settings. It names hello@links-mate.com as the contact; update it there if that changes. `.nojekyll` is included so GitHub Pages serves the `.well-known` folder needed later for the Play Store link.

**Expiry**: live rounds expire 7 days after they start (shared tournaments after 180 days). The updated `rules-locked.json` makes expired ones unreadable, and the host's phone deletes them next time it is opened. Ending a round deletes it at once. **Publish the new `firebase/rules-locked.json` again** after uploading this version (Realtime Database > Rules); keep `rules-open.json` to roll back.

**Landing page**: `about.html` (with `img/` screenshots) is a public page for links-mate.com/about.html: what the app does, screenshots, install steps and a Play Store 'coming soon' line. When the Play listing is live, replace that line with the store link. Retake the screenshots if the look of the app changes.

**What visitors see first**: a first-time visitor in a normal browser is sent to `about.html` (the landing page); its *Open Links Mate* button goes to `/?app`. Anyone with saved rounds, the installed home-screen app and the Play Store wrapper go straight into the app. To open the app directly, use `https://links-mate.com/?app`.
