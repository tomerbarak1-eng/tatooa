# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Layout, run and deploy (frontend / backend)

The repo has two folders; paths elsewhere in this file (`app.js`, `art.js`, `assets/`, `server.js`, `api.js`, `db/`) are relative to the folder that owns them.

- `frontend/`: the static site (`index.html`, `app.js`, `art.js`, `styles.css`, `assets/`, …) and `server.js`, which serves those files and forwards `/api/*` to the backend (`BACKEND_URL`, default `http://127.0.0.1:8790`). The browser only talks to this address, so the sign-in cookie stays same-site.
- `backend/`: the API only (`server.js`, `api.js`, `db.js`, `db/`, `.env.example`). It reads `backend/.env`. `GET /healthz` is the health check.
- **Run locally:** `node backend/server.js` (port 8790) and `node frontend/server.js` (port 8787), then open http://localhost:8787. Port 8788 is reserved by Windows on some machines.
- **Database:** Neon project `TATOOA` (`proud-sunset-90959498`). Branch `production` is the live data; branch `dev` is a copy with its own password. Neon CLI: `neon login`, then `neonctl ... --project-id proud-sunset-90959498`.
- **Railway:** project with two environments, `production` (deploys branch `main`) and `dev` (branch `dev`). Each has services `frontend` (root directory `frontend`) and `backend` (root directory `backend`). The backend needs `DATABASE_URL` of the matching Neon branch; the frontend needs `BACKEND_URL`.
- GitHub Pages cannot serve this layout; the public address is the Railway `frontend` domain.

## Overview

A clickable MVP prototype of TATOOA, a two-sided marketplace that connects tattoo clients with tattoo artists. It is a university project (Group 12: Tomer Barak, Shoham Atias, Shiri Shalal), built from their product spec in `PRD.md`. The UI is in Hebrew, right-to-left (`<html lang="he" dir="rtl">`).

The prototype covers the spec's MVP "Must Have" scope: simulating a sketch on a 2D body image, a basic price estimate, and sending a quote request (lead) to artists. It also shows the artist side receiving and handling that lead.

## Product spec (PRD)

`PRD.md` is the source of truth for product decisions. Read the relevant section before adding or changing a feature. This is a summary of what the code must respect.

- **Product:** a two-sided marketplace. Clients (B2C) use it free (freemium). Artists (B2B) join free, and the platform takes a **15% commission that is also the appointment deposit**. The client pays the other 85% at the studio. There is an optional artist subscription (calendar, lead filtering, promotion, deposit clearing).
- **Scope (PRD §4):**
  - **Must Have:** 2D sketch simulation on a photo, a basic price estimate, and sending a lead to artists.
  - **Nice to Have:** LiDAR/video mapping, skin-tone analysis, and the 5-year fading calculator. Show these as "coming soon" unless asked to build them.
  - **Out of Scope for MVP:** a full calendar CRM, in-app deposit clearing and automated license verification. The prototype only mocks them.
  - **Contradiction in the PRD:** in-app deposit clearing is Out of Scope (§4), but it is also the lock-in mechanism (§2, §7). The prototype simulates it. Never add real payment processing.
- **Product rules the UI must keep:**
  - The client never pays more than the tattoo price. The deposit is part of the price, not a fee on top (§7, Platform Leakage).
  - **Watermark lock-in:** sketches and simulations carry the TATOOA watermark until the deposit is cleared. Only then does the artist get the clean stencil. The watermark may be one small corner label instead of the full repeating one (see the "Watermark" bullet under "Realistic studio"); the lock-in itself is the locked clean stencil.
  - **Tattoo Insurance** (free touch-ups) applies only to bookings made through the platform.
  - **Legal:** legal-age (18+) confirmation, a medical disclaimer (the simulation is not a medical commitment and doesn't replace advice on ink allergies or scars), and an IP notice (AI sketches based on references are for inspiration only).
  - **Privacy:** any future body video or photo flow must blur intimate areas and treat body images as sensitive data.
- **User journeys (§5.2, §5.3), mapped to the screens:**
  - **Client:** style and inspiration (prompt, references, cover-up scan) → body photo or scan → simulation (skin-tone ink, fading) → social share → price estimate with a budget check → 3–5 matched local artists → booking request and deposit. In the root app that is `#/studio` → `#/price` → `#/artists` → `#/request` → `#/done`. In the redesign it is `#/create` → `#/scan` → `#/studio` → `#/match` → `#/artist`.
  - **Artist:** verified profile (portfolio, specialty, area, ratings) → a lead arrives as a "client portfolio" (simulation, size, style, skin tone, budget) → approve, counter or decline → health declaration before the visit and aftercare after it. In the root app that is `#/artist`. In the redesign it is `#/crm` → `#/lead`.
- **User stories (§5.1), to use as manual test scenarios:**
  1. A first-timer uploads a forearm photo and places a flower sketch to check its size and placement.
  2. A cover-up client overlays sketches on an old tattoo to see if it is fully covered and doesn't look like a black blob.
  3. An artist gets a lead that already has the placement, size and budget, and filters it against their own prices.
- **Pricing (§6):** for the pilot, the prices come from manually collected price lists and a survey of about 50 artists. Later they come from an ML-updated database with anomaly detection. The engine warns when a budget is unrealistic.
- **Pilot KPIs (§8)**, the funnel to instrument if analytics are added:
  - Try-On rate (finished simulations ÷ users): 40%
  - Lead rate (leads ÷ simulations): 15%
  - Booking rate (deposits ÷ leads): 5%
  - K-Factor from social shares: 1.1
- **Risks (§7):** cold start (free trial for top artists, the watermarked simulator as a viral tool), platform leakage, IP, regulation and medical liability, and simulation realism (build an early PoC of the distortion on different body parts and collect artist feedback).

## Build / run

There is no build step, package manager, linter or test suite. Open `index.html` in a browser. The only external dependency is Google Fonts (Heebo). Everything else is vanilla HTML/CSS/JS.

## Files

- `index.html`: all screens as `<section class="screen" data-screen="…">`, the top nav, the 4-step stepper, and the footer.
- `styles.css`: all styling, in the "Atelier" look (see below). Colors, radius and fonts are CSS custom properties on `:root` (`--ink`, `--paper`, `--paper-2`, `--card`, `--accent` oxblood red, `--ok`, `--warn`, `--muted`, `--line`, `--serif`, `--display`). Reuse them instead of hard-coding values. `--gold` is a legacy name that now equals the accent.
- `app.js`: one IIFE with these sections: DATA, STATE, HELPERS, LEAD STORAGE, DRAWING, STUDIO, PRICE, ARTISTS, REQUEST, ARTIST INBOX, ROUTER, INIT.
- `README.md`: a short Hebrew description for the team.
- `PRD.md`: the group's full product spec, in English.
- `a11y.js`: the accessibility toolbar (see "Accessibility" below).
- `introvideo.js`: the home-page intro video slot (see "Intro video slot" below).
- `livecam.js`: the live camera (see "Live camera" below). `assets/vendor/mediapipe/` holds its hand tracker. `skintrack.js`: follows a patch of skin in the picture, for the same camera.
- `agegate.js`: the 18+ pop-up (see "Age gate" below). Every new frontend file must also be listed in the `STATIC` set in `frontend/server.js`, or the server answers 404.

## Branches

`main` is the stable version, `dev` is the integration branch, and features branch off `dev` (for example `feature/accessibility`). Merge features into `dev` first, and `dev` into `main` when it is tested.

## How app.js works

- **Routing:** hash routes `#/home`, `#/studio`, `#/price`, `#/artists`, `#/request`, `#/done`, `#/artist`. `route()` runs the screen's `enter…()` function, toggles `.active` on the section, and updates the nav and stepper. `#/request` needs `S.artistId`, and `#/done` needs `S.lastLeadId`; otherwise they redirect.
- **State:** a single object `S` (body source/kind/tone, cover-up, sketch id, style, position `x`/`y` as 0–1 fractions, `scale` as a fraction of image width, `rot` in degrees, `opacity`, `placement`, `areaCm`, plus price form values and the chosen artist).
- **Simulation canvas** (`#stage`, 800×1000): `compose()` draws the body (`drawCover`), then the sketch with `globalCompositeOperation='multiply'` so ink sits on skin, then the TATOOA watermark (`drawWatermark`). The same function makes share images and lead snapshots.
  - Built-in bodies (`BODIES`) are SVG path strings drawn with `Path2D`, with shading and skin tones (`TONES`). Cover-up mode adds a faded "old tattoo".
  - Built-in sketches (`SKETCHES`) are path data on a 100×100 box, rendered by `renderSketch(def, style)` (see "Sketches are line designs"). Using `Path2D` instead of SVG images keeps the canvas untainted, so `toDataURL` works.
  - Uploaded images are downscaled. Uploaded sketches go through `removeWhite()`.
  - Gestures: one-pointer drag, two-pointer pinch to scale and rotate, mouse wheel to scale, and keyboard (arrows, `+`/`-`, `[`/`]`).
  - Real size in cm = `S.scale × S.areaCm`, where `areaCm` is the user's estimate of how wide the photographed area is.
- **Pricing** (`estimate()`): `mid = max(minimum, (base + area × perCm2[style] × coverage) × placement × complexity × color × coverUp)`, with the range `mid × spread`, rounded to ₪50. All numbers are in `PRICING`. A budget below the low end shows a warning and a suggested smaller size. `renderPriceBar()` draws the same range on a bar with a pin for the budget (purely visual and `aria-hidden`; the text next to it says the same).
- **Before/after slider:** `initCompare(box)` turns a `.ba` box into a drag handle (pointer events, plus a hidden `<input type=range>` for keyboard and screen readers). The home picture's tattoo is `assets/photos/hero-rose.webp` (a Redouté rose, CC0), chosen by Shiri; it is not a studio sketch. It is used only on the home hero (`#heroBA`, rests at 70 after a short sweep that is skipped when animations are off). The studio has no before/after comparison. The "before" half is `compose(..., { bare: true })`, the skin without the tattoo.
- **Sample lead:** while the artist inbox is locked or empty, `renderSampleLead()` shows one made-up request (never saved, buttons disabled) so a visitor can see what a lead looks like.
- **More than one tattoo:** `S.extras` holds up to 3 more tattoos on the same picture (the active one is in the usual `S` fields, "+ קעקוע נוסף" adds, pressing a tattoo selects it). They are drawn in `compose()`, saved with the comparison and "resume", and cleared when the body picture changes. **Known limit:** the price estimate and the stencil use only the active tattoo, although the picture sent to the artist shows all of them.
- **Matchmaking:** `rankedArtists()` scores the demo `ARTISTS` by style match, budget fit, cover-up specialty and rating. The artists screen opens on the best 5 (PRD 5.2: 3-5); the `#allArtistsBtn` button shows all 10 demo artists, best match first. An artist's quote is `max(min, mid × factor)`.
- **Calendar:** `mountCalendar(host, input, artistId, exceptId)` is the date picker in the request form (`#rCal`) and in the artist's counter offer. Dates are real (from tomorrow, 3 months, closed on Saturday, one slot on Friday); the workload is **demo data** (`demoBusy()`, fixed per artist and date). A slot is really blocked when another lead of that artist is `approved` or `booked` in it (`slotHeld()`). In server mode a client only loads their own leads, so other clients' bookings are not visible to them: that needs a backend endpoint. The choice is saved as text in the existing `client.dates` / `counter.date`. This is a picker, not the calendar CRM that the PRD puts out of scope.
- **Deposit:** `depositOf(q)` = 15% (`PRICING.deposit`). The remaining 85% is paid at the studio.
- **Leads:** `Store` saves them in `localStorage` under `tatooa.leads.v1`, with every access in try/catch and an in-memory fallback. A lead holds the client details, the price details, a watermarked JPEG snapshot (`sim`) and a clean PNG stencil (`stencil`).
- **Artist inbox statuses:** `new` → (`countered` →) `approved` → `booked`, or `declined`. The clean stencil can only be downloaded once the status is `booked` (deposit cleared). That is the spec's watermark lock-in.

## RTL and mobile

- Use logical properties (`margin-inline-start`, `inset-inline-start`); "start" is on the right.
- Canvas text uses `direction='rtl'`.
- There is one breakpoint, `max-width:900px`, where every grid collapses to one column and the sticky stage and price panels become static.
- The canvas has `touch-action:none` so drag and pinch work on phones.
- Watch class names: `.lead` is the inbox lead card, and the home intro paragraph is `.intro`.

## "Atelier" design (branch `feature/ux-redesign`)

The root app now follows the team's newer UX/UI screens (7 PNGs, kept outside the repo). It is a light editorial look, not the dark neon Stitch direction below.

- **Look:** off-white paper (`--paper`), ink black, oxblood red accent (`--accent`), sharp corners (`--radius:2px`), serif Hebrew headings (`Frank Ruhl Libre`), condensed Latin wordmark and numerals (`Bebas Neue`, `--display`), body in `Heebo`. Small tracked-out English labels (`.eyebrow`, `.mini-label`) sit above headings. Black primary buttons that turn red on hover, red `.btn.accent` for promos.
- **Screens:** home (hero, 4-step `.flow`, `.callout`, clients/artists cards), studio, price, artists, request, done, artist inbox, plus two static pages with no JS: `#/cover` (Cover-Up how-to) and `#/process` (4 steps, `.pillars`, FAQ with `<details>`). The router already handles any `.screen[data-screen]`, and the header `data-nav` links mark the active page.
- **Process pictures:** the four steps in `#/process` use `figure.ph.shot` with `assets/photos/process-1..4-*.jpg` (3:2, black and white, red only for the app's own accents). The step number is HTML text on the picture, not part of the file. `process-3-order.jpg` is a picture of the real order summary, so remake it if `orderSheet()` changes a lot.
- **Photos:** the design uses black-and-white photography that is not in the repo. Placeholders (`.ph`) mark where photos go, and the hero canvas is greyscaled with CSS. Don't invent people or studio facts.
- **Copy:** the design mock-ups contain made-up claims (years of experience, precision in mm, ISO sterility standards, a named founder). They were **not** copied. Facts on the pages come from `PRD.md` (15% deposit, 85% in the studio, 3-5 artists, free simulation). Keep it that way.
- **Gotchas:** `.card.done` (not `.done`) is the confirmation card, because the stepper also gets a `done` class. The router focuses each screen's `h1` (`tabindex="-1"`), so its outline is hidden.
- **Not built from the design:** the 3D / anatomical studio, "calibration engine" panels, match-percentage rings and AR/LiDAR widgets. They map to features that are "coming soon" in the PRD.

## Accessibility (branch `feature/accessibility`)

Goal: Israeli Standard 5568 (based on WCAG), aimed at WCAG 2.x level AA. The Kol-Zchut page the group used says the standard applies to sites that serve the public in Israel, requires an accessibility statement, and does **not** state the conformance level or mention toolbars, so don't claim full conformance or that the toolbar alone makes the site accessible.

- **In the markup:** skip link to `main` (`tabindex="-1"`), landmarks (`header`, `nav`, `main`, `aside` banner, `footer`; the stepper is a `nav`), one `h1` per screen and no skipped heading levels (artist and lead cards are `h2`), `lang="en"` on Latin-only labels, no text under 12px, a per-screen `document.title` set in `route()`, and visible focus rings (white halo on dark surfaces).
- **Labels:** a `<label>` binds to the **first labelable descendant**, and `<output>` is labelable, so the studio sliders use `for=` explicitly. Keep that if you add an `<output>` inside a label.
- **`a11y.js`:** a self-contained toolbar ("נגישות", bottom end of the page): text size 100/115/130/150% (`--a11y-scale` on `<html>`, so use `rem`, never `px`, for text), high contrast, underlined links, readable font, stop animations, stronger focus. It sets `a11y-*` classes on `<html>`, remembers choices in `localStorage` (`tatooa.a11y.v1`), and turns "stop animations" on by default when the OS asks for reduced motion. The styles are the last block of `styles.css`. When you add a coloured surface, add a matching `html.a11y-hc` override.
- **Statement:** `#/accessibility` (linked from the footer and the toolbar). The coordinator is Tomer Barak (set by Tomer). The phone and email in the "פנייה בנושא נגישות" block (`dl.contact`) are the real details Tomer gave on 2026-12-27, as `tel:` and `mailto:` links. Change them only when the group says so, never invent others.
- **Checked:** a custom script for contrast, headings, landmarks, names, language and font size on every screen in normal, high-contrast and 150% text modes, plus overflow at 320px. A first axe-core run (before the fixes) found landmark, heading-order and ARIA issues. **Not done:** a human screen-reader test (NVDA/VoiceOver/TalkBack), an external accessibility audit, or an axe re-run after the fixes.

## Aftercare page

- `#/aftercare` (linked from the footer) is a static screen with general tattoo-aftercare guidance; styles are the `.care-*` block at the end of `styles.css`. Every medical statement carries a `[n]` link to the page it came from (Cleveland Clinic, Government of Western Australia, Better Health Channel, AAD, FDA). Do not add medical advice without a source, and keep the "לא מחליף ייעוץ רפואי" note at the top. It was not reviewed by a medical professional.

## Live camera (branch `feature/live-camera`)

- One button (`[data-live-open]`) in the studio's sketch step, after the upload, opens `#liveDialog` with the chosen or uploaded sketch and the studio's current area. `initLive()` in `app.js` gives `livecam.js` the sketch, the area, sharing and the move to the studio.
- **Areas** (`SPOTS`): back of hand, forearm, calf and thigh only. Shiri's decision: no intimate areas, for privacy. Don't add chest, belly, hip or buttocks.
- **"להצמיד כאן" works on every area** (Shiri's request). `skintrack.js` follows a patch of skin by its own texture (move, turn, scale). It doesn't recognise bodies and needs no download. When it loses the place it says so.
- **Forearm, calf and thigh:** the visitor aims a dashed frame and attaches to what is inside it. The forearm used to be guessed from the hand's direction; the design drifted, so that was removed.
- **Back of the hand:** the MediaPipe Hand Landmarker **0.10.21** (Apache 2.0, self-hosted, unmodified, about 18 MB, loaded only for this area) places the design by itself, and `follow()` keeps it from trembling. Attaching fixes it to the skin under the design; the tracker then rests until "להצמיד מחדש" or until the place is lost. Don't upgrade to 1.x without checking: 1.5.0 posts usage reports to `odml.pa.googleapis.com`, and the page promises that nothing is sent. `server.js` serves only the four files in `TRACKER`.
- **Privacy and consent:** starting needs the tick in `#liveConsent` (18+, agrees to the camera, films only themselves, no intimate areas). Frames stay in the browser and nothing is stored. The background is blurred by default, and for legs everything outside the frame is always blurred. The camera stops on capture, on close and when the tab is hidden. A captured picture leaves the device only if the visitor shares it or sends a quote request with it.
- **Legal wording:** the notice explains and asks for consent instead of a blanket "at your own risk" waiver, because Israel's Standard Contracts Law presumes such waivers unfair. The request form's "מה קורה עם הפרטים שלי?" covers what section 11 of the Privacy Protection Law asks for. This is not legal advice: have a lawyer check it before a real launch. Keep these texts true if the data flow changes.
- Sizes in cm assume an average adult. The camera needs https (or localhost). Tested only with a fake camera fed by the library's photos; a real hand or leg and phones need a manual test.

## Age gate (branch `feature/age-gate`)

- A pop-up (`#ageGate`, `agegate.js`, styles at the end of `styles.css`) asks "are you 18 or older?" every time the page is opened or reloaded. It implements the PRD's legal-age (18+) confirmation.
- Nothing is stored. "18+" lasts until the page is reloaded or closed; moving between screens (`#/studio` ...) does not ask again. "Under 18" blocks the whole site (page content stays `visibility:hidden` and `inert`) until the next reload, which asks again.
- `agegate.js` is loaded from `<head>` and adds `age-need` to `<html>` before the body is parsed, so the page never flashes. While asking, the page shows blurred behind the pop-up and is `inert`; the accessibility toolbar (`.a11y`) is left usable on purpose.
- It is a self-declaration, not a verification: it runs in the browser and a reload can answer again. Don't describe it as age verification. The request form still has its own 18+ checkbox (`#rAge`).

## Intro video slot (branch `feature/intro-video-slot`)

- Home screen, directly under the hero: `<section id="introVideo">` (dark band, copy on one side, 16:9 player on the other) plus a "▶ צפו בסרטון" button in the hero's `.cta-row` (`#introVideoCta`) that scrolls to it and focuses the play button. Logic is in `introvideo.js` (listed in `STATIC`), styles are the last block of `styles.css` (with `html.a11y-hc` overrides).
- **Empty by default:** while `data-src` on `#introVideo` is empty the section and the button stay hidden, so the page looks exactly as before. Add `?introvideo` to the address to preview the empty frame.
- **First video (31 s, replaced on 2027-01-01, see the "Update" bullet below; its files stay in the folder but are not loaded, and the subtitle chooser described here no longer exists):** `data-src` pointed to `frontend/assets/video/tatooa-noa-clean.mp4`, the virtual presenter Noa (31 s, 720×760, H.264 + AAC, 2.8 MB, supplied by Tomer on 2026-12-25). The label "מגישה וירטואלית · דמות וקול שנוצרו במחשב" is burned into the picture and must stay visible. **Subtitles** are the visitor's choice (Shiri's request): none, Hebrew or English, with the `#ivCc` buttons; until a choice is made they follow the site's language. They are `tatooa-noa-he.vtt` (`data-captions`) and `tatooa-noa-en.vtt` (`data-captions-en`). Tomer's original, `tatooa-noa-presenter.mp4` (720×900), has the Hebrew burned in below line 760, so the site uses a copy whose H.264 header crops the height to 760; the picture data is the same, nothing was re-encoded. The player stays 4:5 with the picture at the top, and the subtitles and controls use the black strip under it. The original is kept in the folder but not loaded. If the video is replaced, replace both `.vtt` files too. `data-poster` is a still from second 1 (`tatooa-noa-clean-poster.jpg`). `data-ratio="4/5"` makes `introvideo.js` set `--iv-ratio` and the class `iv-portrait` (narrow player, 380px at most, centred on mobile) instead of black bars in a 16:9 box. The mp4 was only remuxed with `-movflags +faststart` (streams copied, nothing re-encoded).
- **Update 2027-01-01:** the video is now `tatooa-noa-v2.mp4` (44 s, 1080×1350, 10.6 MB, supplied by the team), with poster `tatooa-noa-v2-poster.jpg`. Hebrew captions are burned into the picture for the whole video, so the player has no `data-captions` (a Hebrew track would show every line twice); `tatooa-noa-he.vtt` holds the full text in case a clean cut of the video replaces this one. The ENG switch swaps to `tatooa-noa-v2-en.mp4` (`data-src-en`), a second cut with English captions burned over the Hebrew, made with AVFoundation on a Mac; if the video changes, both files must be remade. `tatooa-noa-en.vtt` is kept as the text but is no longer wired up. The text was transcribed with Whisper and corrected by hand. **Known gap:** this video does not show the live camera ("קעקוע חי במצלמה"); a script for a 60 s version that does is outside the repo (`TATOOA-promo-video/noa-60s-script-and-scenes.md`). The visitor can no longer turn the Hebrew captions off.
- **Serving video:** `frontend/server.js` serves `assets/video/*.mp4` through `sendVideo()` with HTTP Range support (206/416, `Accept-Ranges`), which Safari/iOS need to play and which makes seeking work; the poster jpg goes through the normal `ASSET` rule. To replace the video, overwrite the file (same name, caches last a day) or fill `data-src` with another link: a YouTube or Vimeo link (opens as a youtube-nocookie / Vimeo `dnt` embed) or a direct https link to an `.mp4`/`.webm`. Other optional attributes: `data-captions` (`.vtt`, direct files only), `data-title`.
- **No autoplay, no third-party request before the click:** the section is a poster/play-button "facade"; the iframe or `<video>` is created on click, and leaving the home screen puts the facade back so nothing keeps playing in the background. A failed load shows a message with a link to open the file directly.
- Copy on the band names only what the video itself says (Noa, the virtual guide); no other claims. Tested: no video (hidden), YouTube facade, direct file (`<video>` with captions track and error fallback), the real Noa video locally (plays with sound after the click, seeks, Range 200/206/416, facade comes back after leaving the home screen, 375px with no horizontal overflow). Not tested: a real touch device or Safari/iOS, high contrast + 150% text with the real video.

## English version (i18n.js, i18n-en.js)

- The black and red `EN` button in the top bar (and in the age gate) switches the whole site to English and back. Any `[data-lang-toggle]` element is a switch; the choice is kept in `localStorage` (`tatooa.lang.v1`). It doesn't reload the page, so the simulation and the age answer are kept.
- Keep writing the site in Hebrew. `i18n.js` watches the page and swaps every text and label for its line in `i18n-en.js` (`Hebrew => English`, `{0}` for a changing part), and sets `lang` and `dir` on `<html>`. **When you add or change Hebrew copy, add or change its line too**: text without a line stays in Hebrew.
- Text that is not on the page (canvas, `confirm()`, share text, file names) goes through `say()` in `app.js` or `TatooaI18n.t()`. Words written in CSS `content` have an `html[lang="en"]` override at the end of `styles.css`.
- Stored data (leads, chosen dates) stays in Hebrew and is translated only on screen; what users type is never translated on purpose. The intro video is in Hebrew with the Hebrew captions burned in, and an ENG switch plays a second cut with English captions (see "Intro video slot"). The English medical and legal lines were translated by us, not reviewed by a professional.

## Order summary: print / PDF

- The small printer button on `#/done` (`#printOrder`) calls `window.print()`; the browser's own dialog prints or saves a PDF, so there is no library. `orderSheet(lead, artist)` in `app.js` fills the hidden `#orderSheet` (simulation, appointment, tattoo, client, costs) and the last block of `styles.css` (`@media print`) shows only it on one A4 page. Other screens print as before.
- The text follows the lead status, so it says the appointment is not booked until the status is `booked`. Keep the "not a receipt" line and the watermarked `sim` image (never the clean stencil).

## Realistic studio (branch `feature/realistic-studio`)

- **Studio flow (branch `design/realistic`):** pick a body area from thumbnails of real photos, then place the sketch on it. `BODIES` in `art.js` holds, per area, the photo (`assets/photos/`), a 4:5 crop (`box`), the window width in cm (`cm`) and the default tattoo `spot`. Crops must not show a face or an existing tattoo. There are no drawn figures and no gender, side or skin-tone pickers.
- **Sketches are line designs:** all of them are drawn in code in `art.js`, so there is no source image to credit (the credits page says so). The lists are `MINI` ("סמלים קטנים"), `MANDALAS` ("סמלים"), `MORE_PLANTS` + `FINE_PLANTS`, `ANIMALS`, `BIRDS`, `SEA`, `INSECTS`, `FIGURES`, `TOOLS` and `FINE_SKY` + `MORE_SKY`. An entry is `[id, name, parts]` on a 100×100 box; the comments above the code explain parts, options and the shape helpers (`P`, `C`, `S`, `tube`). Shapes hide what was drawn before them, so draw from the outside in. `renderLine` draws each style: outline in fine line and minimal, dot shading in realism, chosen shapes solid in blackwork, tints in `color`. Every name needs a line in `i18n-en.js`. Keep the fine designs thin with sharp corners, at Shiri's request; the heavier `BOLD` designs (next bullet) are a deliberate exception that Tomer accepted on 2027-01-01. They replaced all the museum scans (`plate-*`, `T1`–`T100`). Colour is chosen only in step 3 ("סגנון"); step 2 has no colour category, at Shiri's request.
- **Bold designs:** every category also has heavier flash-style motifs (`BOLD` in `art.js`, ids `bold-*`), spread evenly between the fine ones by `mixed()` so the grid is never a fine block followed by a heavy one. Their lines are thicker, the part option `k` fills a shape solid black in every style except colour, and `cut` carves a line out of that black.
- **Do not add:** photos or tattoos scraped from Pinterest or search engines. A new photo needs a license that allows it (the current ones are Unsplash) or a written agreement, plus a line in `CREDITS.md` and on `#/credits`. The PRD's IP clause (section 7) and privacy rules apply.
- **Watermark:** the on-screen studio preview and the home hero have none (`compose(..., { watermark: false })`). Share images carry the full repeating watermark. The comparison pictures, the quote request image (the lead snapshot sent to artists, also on the printed summary) and the sample lead carry one small corner label (`compose(..., { watermark: 'small' })`, `drawSmallMark`) so the tattoo stays readable; PRD section 2 was updated for this. The clean stencil stays locked until the deposit is cleared, which is the real lock-in. Pictures saved or leads sent before this change keep the old full watermark.
- **Cover-up** needs an uploaded photo of the existing tattoo; the built-in bodies never fake an old tattoo.
- `server.js` serves `assets/photos/*` and `assets/body/*` (jpg, png, webp), plus `assets/video/*` (the intro video's mp4 with Range support and its poster jpg).

## Older redesign (Stitch dark UI), superseded by the Atelier design


The team's UX/UI lives in the Stitch project "AI Tattoo Visualizer Platform" (id `1920239853417980523`), which has 8 Hebrew mobile screens. Read them with the Stitch MCP (`list_screens`, `download_file`). The designs use the name "InkSphere / דיותא", but the app is called **TATOOA**, so keep that name.

- `redesign-wip/index.html` is the new markup for those screens. It does **not** have its own `styles.css` or `app.js` yet, so it doesn't run. The root `index.html` is still the working version.
- Design tokens: background `#111319`; surfaces `#0c0e14` / `#191b22` / `#1d1f26` / `#282a30` / `#33353b`; text `#e2e2ea`, muted `#b9cacb`; cyan accent `#00f2fe` (text on it `#00373a`); pink `#ff4a8d`; gold `#ffba38`. Font: Rubik. Icons: Material Symbols Outlined. Layout: mobile-first, fixed top bar with an artist/client toggle, 5-tab bottom bar.
- Screen map:
  - 1 Discovery feed `#/home`
  - 2 Create sketch `#/create` (generator / upload / cover-up)
  - 3 AR camera / body photo `#/scan`
  - 4 Visualizer `#/studio` (sliders, 5-year fading, sharing)
  - 5 Pricing + matchmaking `#/match`
  - 6 Artist profile + booking with deposit `#/artist`
  - 7 CRM dashboard `#/crm`
  - 8 Lead detail `#/lead`
  - plus `#/done` and `#/profile`
- To finish it, write `redesign-wip/styles.css` and `redesign-wip/app.js`. Reuse the logic in the root `app.js` (`Store`, `compose`, `renderSketch`, `builtinBody`, `estimate`, `rankedArtists`, `depositOf`, the gestures), test the flow, then move the files to the root.

## Stitch project for TATOOA

- Project "TATOOA – UX/UI (PRD, Group 12)" (id `5979183669137206924`) has the design system **TATOOA Neon Ink** (`assets/1584944931328499491`): dark, cyan `#00f2fe`, pink `#ff4a8d`, gold `#ffba38`, Rubik, roundness 12.
- Generating screens through the Stitch MCP timed out every time and produced no screens, so the screens are made by hand in the Stitch UI.
- `stitch-prompts.md` holds the 8 copy-ready prompts, one per PRD screen, plus the table of prototype links between screens.

## Content caveat

All artists (names, studios, ratings), the pricing table and its multipliers are **demo placeholders** made up for the prototype. Payments, license verification, health forms and AR/LiDAR are mocked or shown as "coming soon". Don't present them as real. Replace the pricing table when the group has real data (the planned survey of about 50 artists).

## Sign-in and leads in Neon (server.js, api.js, account.js)

- `api.js` serves `/api/auth/*` (forwards to Neon Auth; users live in `neon_auth."user"`, same database) and `/api/leads` (`public.leads`, through `db.js`). The browser holds only an HttpOnly cookie; every call needs `X-Tatooa: 1`.
- With the server running, sending and viewing requests needs a signed-in user, and each user sees only their own (a Neon Auth `admin` sees all). A failed save is shown to the user; never fall back to the browser silently.
- Without the server (GitHub Pages) the app stays in demo mode with `localStorage`, and there is no sign-in.
- `.env` needs `DATABASE_URL` (never commit it). The app's tables are in `db/app_schema.sql`; `db/migrations/` is a fuller draft the app does not use.
- `#/account` has a live database check (`/api/db-check`).

## Body and design library

- The studio starts with a woman/man choice, then a whole-body map (`MAPS` in `art.js`); clicking an area opens close-ups. Close-ups are listed in `SHOTS` as "photo area x y h": a 4:5 window of height h centred on skin point (x, y), all fractions of the photo.
- The front maps (and so the gender-choice cards) use clothed photos so the first screen is not revealing: woman `B82` (standing, red cap, white tank top and shorts, Pexels), man `B79` (everyday clothes, Unsplash). Both are cropped from the nose line down and centred (`at` in `MAPS`); keep them matched if a photo changes. `B81` is only used for close-ups. Clothing hides chest, ribs and shoulders there, so those areas open close-ups from other library photos. The man's back map is `B80` (beige t-shirt and jeans, cut off at the thigh, so that view has no calf or ankle spot); the back close-ups behind its spots still crop bare skin from other library photos (for example `B3`).
- Designs are grouped by `CATEGORIES` in `art.js`. `library.js` holds only the body photo list.
- A new photo needs a row in `library.js` and in `CREDITS.md`.
- **Modesty:** close-ups that show too much (bare chest or ribs, bra or bikini shots, and similar) are not offered. Full bare backs down to the waistband (`B84`, `B90`, `B99`) and front thighs under shorts (`B91`-`B94`) were added at Shiri's request and are fine. The user decides the unsure ones (ask, show a contact sheet). A cloth cover over the body photos was tried (PR #30) and reverted because the studio felt like looking through binoculars. When a photo loses its last close-up, delete its file and its rows in `library.js` and `CREDITS.md` (the credits page counts the list by itself). An area with no close-up left drops off the body map (`mapAreas` and the map points filter by `shotsFor`). Artist portfolios in `app.js` name body shots by key, so check them when removing one.
