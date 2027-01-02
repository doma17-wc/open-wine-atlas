# Trial Reels (@openwineatlas)

Since 29 Dec 2026 Stefano wants 5 Trial Reels a day ("puoi veramente fare i video come meglio credi, studia il mercato e vedi cosa va tanto. prenditi spunto da burgundy atlas"). Instagram shows a Trial Reel to people who do not follow us. It is public, but it is not on the profile and not in the feed of followers. We use them to find out what makes strangers stay, and to win new users.

## The 3D flight
`trial.py spec.json DIR` makes one finished reel (about 13 s of film in 5 to 6 minutes). `flyover.py` draws it: real relief (tiles.mapterhorn.com), the atlas' own outlines (web/data/*.pmtiles of main), a camera that flies, vineyards that rise and light up. It is our own look. Never copy the look, the texts or the films of another account.

    pip install --break-system-packages numba pmtiles mapbox-vector-tile opencv-python-headless scipy soundfile pillow
    OWA_MAIN=/home/claude/main python3 trial.py specs/x.json DIR --still     # one picture per line, DIR/sheet.jpg: look first
    OWA_MAIN=/home/claude/main python3 trial.py specs/x.json DIR             # the film, DIR/x.mp4

- DIR needs l0.wav, l1.wav ... from ../autopilot/voice_tts.py first. Times in the spec can be beats: "b1" (line 1 starts), "e1" (line 1 ends), "end".
- Worked example: specs/la-romanee.json with la-romanee.lines.json. All fields are explained at the top of flyover.py.
- `tiles` is the file that holds the outlines: fr-dijon (Côte d'Or, Chablis), fr-macon (Mâconnais, Beaujolais, Côte Chalonnaise), fr-bordeaux, fr-avignon and fr-valence (Rhône), fr-colmar, fr-tours, fr-angers, de-rlp, us-ava ... `overview` for a whole region. If an id is not in the file, flyover.py stops and says so.
- `km` 3 for one vineyard, 6 to 8 for a village, 12 and more for a region (raise `lift` and the camera distance with it). Styles: ink, dawn, wine, snow, moss, lava, lake, night. `ufo` is a flying saucer with a beam (worked example: specs/flying-saucers.json), `clip` keeps only a part of a vineyard in `hl` (specs/monts-damnes.json). `glow` is a low sun or its path on water, `steep` lights only terrace walls (worked example for both: specs/lavaux-three-suns.json). `paths` draws a line that grows over the ground (worked example: specs/rooster-border.json). `water` paints a river, `scrim` darkens the picture behind the text (0.35 to 0.55), `fog` 45000 for a whole region.
- The foot line "for adults 18+" stays on every frame.
- One foreground command must end within 10 minutes: render one reel per command. A film with the camera near the horizon is slower: `--part 1/2`, then `--part 2/2` in a second command.

`log.json` has one object per reel, with what was tested and, later, its numbers.
