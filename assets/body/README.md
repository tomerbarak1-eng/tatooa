# Real body photos (not added yet)

The studio currently draws the bodies in code. To move to real photos, the group needs photos it has the right to use: people who agreed in writing (a model release) that the photos appear in a public website, or photos from a stock service whose license allows it for this use. Do not use photos taken from Pinterest, Google Images or social networks, and do not use photos of people who did not agree.

## Shot list (a woman and a man, adults, no face, no existing tattoo, plain background, even daylight)

Front: neck, shoulder, chest, upper arm, forearm, back of the hand, ribs (side), thigh, calf, ankle.
Back: neck, shoulder, back, upper arm, forearm, back of the hand, thigh, calf, ankle.

Each area as a portrait photo (4:5), at least 1600 x 2000 px, skin filling most of the frame, the limb straight and relaxed, JPEG under 600 KB.

File names: `woman-forearm.jpg`, `man-forearm.jpg`, `woman-back.jpg`, ... (`<woman|man>-<area>.jpg`). Keep a line per photo in `CREDITS.md` with the person's agreement or the stock license.

When the photos exist, `app.js` can load them in place of the drawn area (ask to build it). Photos are served from `assets/body/` by `server.js`.
