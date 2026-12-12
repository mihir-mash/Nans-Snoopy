# Nans' Little Snoopy

Anouk’s birthday gift opens in a pixel meadow with Snoopy asleep beside his red treat house. Tap him to see his birthday greeting. After he wakes, rub his head, offer him biscuits, or play one of three games to collect lilies.

The app runs entirely in the browser with React, TypeScript, Vite, CSS animation, Web Audio, and a Canvas flight engine. Fonts, photographs, word lists, sound, and artwork are served locally.

## Run on Windows

Install Node.js 22.12 or newer. In PowerShell, open the project folder and run the following commands.

```powershell
Set-Location "C:\Mihir\Degree\Activities\extra\Nans\snoopy"
npm ci
npm run dev
```

Open the loopback URL printed by Vite, normally `http://127.0.0.1:5173`. Press Ctrl+C in the server terminal to stop it. If PowerShell blocks the npm script wrapper, use `npm.cmd` in the same commands. The development server listens on your computer’s loopback interface.

## Playing

- **Pet care.** A quick tap wakes Snoopy. His first greeting lasts about four seconds. Once awake, a quick tap startles him. Rub back and forth across his head for five seconds to make him hold a heart. Release, then tap him once to receive a lily. Another complete rub can earn another flower.
- **Move Snoopy.** Hold his body briefly, then drag him to another spot on the grass. He stays there when you return from a game.
- **Treats.** Drag from the red treat house and release the biscuit at Snoopy’s mouth. Pause near his mouth and deliberately pull away to tease him. An unused biscuit returns to the dispenser.
- **Rest.** Snoopy sits after ten seconds of inactivity and sleeps after sixty seconds measured from the last interaction. Games, the care guide, and backgrounding the app pause his clock.
- **Tic-tac-toe.** Pick Snoopy or Woodstock and choose Easy, Medium, or Hard. Woodstock opens. A line of three wins one lily. Changing a character or difficulty starts a fresh board. Hard uses minimax.
- **Flappy Snoopy.** Tap the playfield or press Space to flap. P or the pause button suspends flight. Each passed pair scores one point. The two pipes share a photograph. Photos cycle from 01 to 32 and the sky changes after each completed set. Each 32-point milestone earns one lily immediately.
- **Unlimited Wordle.** Enter five letters using the on-screen or physical keyboard. Green marks an exact match, yellow marks a remaining copy elsewhere, and grey marks a letter with no remaining match. Six attempts are available. Solving earns one lily. An unfinished puzzle resumes when you return. Replacing a partly played puzzle requires confirmation and leaves completed-puzzle statistics intact.
- **Lily collection.** The pink collection button opens Anouk’s album. Each flower shows its source and date. Four flowers fit on a page, newest first.
- **Keyboard pet care.** Tab to Snoopy and press Enter or Space to tap him. Hold R while he has focus to pet him. Press Enter on the treat dispenser to feed him. Escape closes a guide or sound dialog.

## Edit Snoopy’s dialogue

Edit [src/content/dialogues.json](src/content/dialogues.json). The first greeting defaults to `Happy Birthday Anouk!`. Every other category accepts a list of lines. For example, you can edit the `lily` entry to read as follows.

```json
"lily": [
  "I picked this one for you, {nickname}.",
  "Another lily for your meadow, {name}!"
]
```

Each event advances only its own counter. After the last line, that category starts again at the first. Normal wake-ups have a different counter from the first birthday greeting. An empty list hides the bubble. Use `\n` inside a JSON string for a line break. Names can be written literally or inserted using `{name}` and `{nickname}`. Keep the category names and valid JSON punctuation. Long messages offer a Next button to read each page. The loader picks up edited text without React changes.

## Change settings

| File | What it controls |
| --- | --- |
| [appConfig.ts](src/config/appConfig.ts) | App name, recipient, nickname, primary palette, and default music and effects volumes. The production manifest uses the configured app name and theme. Saved audio preferences take precedence over defaults. |
| [petConfig.ts](src/config/petConfig.ts) | Inactivity and sleep thresholds, dialogue and reaction lifetimes, tap and rub tolerances, and mouth proximity. |
| [animationConfig.ts](src/config/animationConfig.ts) | Sleeping frames, blinks, wake and recoil movement, continuous rubbing time, heart particles, lily flight, cloud speed, dialogue fades, tile flips, and screen transitions. Timing values are in milliseconds. |
| [gameConfig.ts](src/config/gameConfig.ts) | Computer response delay, flight gravity, flap impulse, gap limits, speed progression, pipe spacing, and lily milestone. The 32-photo sky cycle follows the photograph set independently of the reward setting. |
| [audioConfig.ts](src/config/audioConfig.ts) | Relative snoring level and the supplied sample for each effect, including the lily reward. |
| [assetInventory.json](src/config/assetInventory.json) | Exact-case original paths, derived sprite paths and bounds, layered backgrounds, reference images, numerically ordered photographs, and audio. |
| [answers.txt](src/content/answers.txt) and [guesses.txt](src/content/guesses.txt) | Curated answers and accepted five-letter guesses, one lowercase English word per line. Every answer must also occur in the accepted list. |
| [manifest.webmanifest](public/manifest.webmanifest) | Short install name, root scope, launch URL, standalone mode, and home-screen icons. |

The main layout lives in `src/App.tsx`. Pet transitions and gesture tracking live in `src/pet/machine.ts`. Each game has its own engine and view in `src/games`. Shared progress rules live in `src/state/progress.ts`.

## Artwork, photographs, and sound

The [asset inventory](src/config/assetInventory.json) maps all 94 supplied files under `public/assets`. The originals remain in their supplied folders and retain their filenames, including the uppercase S in `Sleep_1.png`.

| Supplied folder | Use |
| --- | --- |
| `snoopy/` | Eleven frames for sleeping, standing, petting, sitting, hurt, loving, giving a lily, happy, sad, and thinking. |
| `items/` | `heart.png` for touch particles and `liliiesss.png` for rewards and the collection. The six vase PNGs show zero through five lilies. |
| `backgrounds/home/` | Northleaf sky, far, mid, near, and cloud layers on a shared scale. The supplied preview is the alignment reference. A small grass surface grounds Snoopy’s feet. |
| `games/tic-tac-toe/` | `x.png` is Woodstock and `snoopy_o.png` is Snoopy. |
| `games/flappy/` | `fly.png` for flight and `crash.png` for landing. The four background packs use 6, 4, 4, and 3 numbered layers. The original composites are retained as references. |
| `games/flappy/obstacles/` | All 32 original JPEGs, `01.jpeg` through `32.jpeg`, cropped to the pipe silhouettes at render time. Photographs use smooth filtering while character sprites use pixel rendering. |
| `games/audio/` | `background.mp3` streams across screens. `snore.mp3` loops in the sleeping meadow. `hit.mp3`, `pet.mp3`, `win.mp3`, and `lose.mp3` accompany events. `whimper.mp3` plays when Snoopy is teased. `horror_hit.mp3` is inventoried as the optional alternate impact sound. |

The display copies in `public/display/` remove transparent padding and isolated export specks. Both sleeping frames share one crop. The poses share a foot baseline and have individual display heights to preserve posture. The three app icons use the supplied Snoopy marker. Interface icons and the biscuit dispenser are pixel geometry.

**To replace an asset**, put your replacement in the corresponding asset folder. For a renamed character, change the path in the `sprites` map in [prepare-assets.py](scripts/prepare-assets.py). Regenerate the manifest, display copies, and icons after replacing images. Python and Pillow are only required for regenerating artwork.

```powershell
py -m pip install Pillow
py scripts/prepare-assets.py
```

The generator expects the numbered photo set and the four numbered background folders. Keep each layer in a pack on the same-size canvas. If you manually edit the generated JSON, carry that change into the generator before running it again. Rebuild after replacement. [make-ui.py](scripts/make-ui.py) regenerates the interface icons separately.

The local guess list contains 6,476 five-letter entries from SCOWL via `wordlist-english` 1.2.1. The answer pool contains 2,400 selected words. The source notice is in [wordlist-Copyright.txt](liscences/wordlist-Copyright.txt). The build includes word-list, background, and font notices in `dist/notices/`.

## Test and build

```powershell
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:browser
npm run preview
```

The production build is the `dist/` directory. The preview usually opens at `http://127.0.0.1:4173`. Browser tests start a preview server when needed. Run the build again before testing source changes against the preview.

The logic suite checks the original asset inventory, hard tic-tac-toe against every legal human response, repeated-letter scoring, answer rotation, ordered dialogue, pet transitions, storage recovery, and reward deduplication. A deterministic flight simulation passes 128 actual pairs and checks the return to the first sky.

Browser tests exercise mouse and emulated touch rubbing, repeated lily cycles, biscuit dragging, initial and later greetings, paused inactivity, games and statistics, concurrent Wordle submissions, audio preferences, offline reloads, and the photograph cache. Viewport checks cover 320 × 568, 390 × 844, 844 × 390, and 1280 × 720. WebKit uses an emulated iPhone profile on Windows. The physical iPhone installation, speaker output, and safe-area appearance still need a device check.

## Deploy privately with GitHub and Vercel

A private GitHub repository restricts source access. The deployed site has its own access settings, including for direct JPEG URLs.

1. Create a **private** GitHub repository. One way to configure protection before any photos go online is to start with an innocuous placeholder site in that repository. Import the placeholder into Vercel and let it create the project.
2. In the Vercel project, open **Security → Deployment Protection** or find **Deployment Protection** under Settings. Enable **Vercel Authentication** and select **All Deployments**. Include the production domain, preview URLs, and generated deployment URLs. Grant Anouk access through the host and check how she signs in. [Vercel’s production protection instructions](https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan)
3. Use a signed-out private window to confirm that the placeholder page and a directly requested placeholder asset both require authorization. Once verified, commit this project’s sources, supplied assets, display copies, UI icons, scripts, and lockfile to your private repository. The included `.gitignore` excludes dependencies, build output, and test results.
4. Set Vercel’s root to the project directory and select Node.js **24.x**. The included [vercel.json](vercel.json) sets the Vite preset, `npm ci`, `npm run build`, and the `dist` output directory. The worker and mutable assets revalidate through HTTP. Deploy through the protected Vercel project over HTTPS. [Vercel’s build settings](https://vercel.com/docs/builds/configure-a-build)
5. Verify the deployed page and `/assets/games/flappy/obstacles/01.jpeg` in a signed-out window on both production and preview domains. Then sign in as an authorized user, open the meadow, and play a game.

## Install on Anouk’s iPhone

1. Open the authorized HTTPS address in **Safari** and complete the host’s sign-in.
2. Tap **Share**, then **Add to Home Screen**. On Safari layouts that put Share in the page menu, open that menu first. Enable **Open as Web App** if offered, and tap **Add**. [Apple’s iPhone web-app guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27)
3. Open **Little Snoopy** from the Home Screen. Complete sign-in there if the host requests it. Tap Snoopy for the greeting and audio unlock. Open Flappy once while online to download the photo set for offline play.
4. On the phone, check portrait and landscape, the mute switch and volume, head rubbing, biscuit dragging, and an offline relaunch. Safari also exposes installation help in the app’s care guide.

The manifest requests standalone display. iOS controls the status bar, safe areas, and home indicator.

## Local progress and offline updates

Progress is saved under `nans-meadow.progress.v1` in LocalStorage. Each lily has a unique event ID, a source, and a timestamp. Vases are derived from this list at display time. New game lilies include the relevant difficulty, score milestone, or Wordle answer and guess count. Older records stay readable with the details available at the time. The memory text is editable in `src/content/lilyMemories.json`. Composite flower positions are measured in `src/config/vaseHotspots.ts`. Match completion, puzzle solving, and flight milestones commit their statistics and flower together. A completed game cannot award again on reload. Where Web Locks are available, tabs serialize writes and re-read the latest save. Wordle keeps the current puzzle, completed guesses, streaks, guess distribution, and answer history. Each new launch starts Snoopy asleep while keeping the collection and statistics.

Dialogue sequence counters use `nans-meadow.dialogue.v1`. Music and SFX have independent mute settings and gain controls in the Sound panel. A genuine gesture unlocks audio, and backgrounding the app pauses playback. Blocked audio leaves the games playable.

The production service worker caches the shell, fonts, display sprites, background layers, and sound files. Opening Flappy requests the 32 personal photos from the same origin in small batches. After downloading, they remain in the authorized browser’s cache for offline use. A first offline visit with a partial photo cache uses the available photos and a plain pipe surface for any missing image. The flight and collision rules still work.

The cache version includes content hashes. During an update, the installed worker continues using its matching app shell. Close all tabs and Home Screen windows for the site, then reopen to let the waiting worker take over. The next worker replaces obsolete app caches and attempts to refresh previously downloaded Flappy photographs. Progress uses separate storage and survives normal app updates at the same origin. Local sessions on different devices, hostnames, ports, or installed browser contexts can have separate collections.

### Clear a development playthrough once

An unused production origin starts fresh automatically. Automated tests use isolated browser profiles. This procedure is for a browser or Home Screen app you previously played in and want to reset. It permanently erases the two app save records at the selected origin, so run it only against development or preview playthroughs you mean to discard.

1. Close other copies of the app at that address. Open the testing app in your laptop browser and open Developer Tools → **Console**. Repeat for each address you actually used, such as `http://127.0.0.1:5173` or `http://127.0.0.1:4173`. A different hostname or port can have a different save.
2. Run these two commands in the app’s console and reload.

```js
localStorage.removeItem('nans-meadow.progress.v1')
localStorage.removeItem('nans-meadow.dialogue.v1')
```

3. On iPhone, for the same precise reset, enable **Settings → Apps → Safari → Advanced → Web Inspector**, connect the iPhone to a Mac, and use the Mac Safari **Develop** menu to inspect the testing tab or Home Screen app itself. Run the same two commands in its Console and reopen the app. If you lack a Mac and the test app has its own dedicated hostname, use **Settings → Apps → Safari → Advanced → Website Data** and delete only that hostname’s entry if listed. That option also removes the site’s sign-in and offline assets. Check the Home Screen copy separately, since it can keep a separate save. Use a new dedicated test hostname if you need to preserve other apps on the existing host. [Apple’s Safari website-data instructions](https://support.apple.com/en-gb/105082) · [WebKit’s remote inspection guide](https://webkit.org/web-inspector/enabling-web-inspector/)

The first visit after the reset shows Snoopy sleeping and one empty vase. The reset leaves the offline cache alone when you use the Console commands. The app never clears progress on launch, refresh, or update.

### Asset clearance before publishing

The [Northleaf download](https://northleafstudio.itch.io/pixel-parallax-backgrounds-6-themes) permits its background in personal and commercial games, and the repository retains its supplied terms. The [CraftPix terms](https://craftpix.net/file-licenses/) permit distribution of games under the applicable asset licence and restrict distribution of art files on their own. The repository records the CraftPix terms link, so confirm the exact pack names and acquisition terms for the supplied Flappy backgrounds. The release includes the playable layers and omits unused reference composites and original sprite copies. Nunito and SCOWL notices ship with the build.

The repository does not identify the source or redistribution terms of the eight MP3s or the rights for the supplied Snoopy and Woodstock artwork. Confirm web distribution permission for these assets and permission to share the personal photos before uploading the game. Keep the Vercel project protected, and test a direct JPEG URL in a signed-out browser before sharing.

An authorized device can retain cached photos after sign-out. Clear the site’s stored data on that device to remove cached assets and local progress. Browser storage quotas, private browsing, and storage eviction can affect retention. When a save write fails, the app continues in memory. [MDN’s browser storage guide](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
