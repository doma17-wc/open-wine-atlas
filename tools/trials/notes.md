# Trial Reels, notes

## 2026-12-30
- Metricool does show Trial Reel numbers in the normal reels metrics (IGRE), so results can be filled after 48 hours.
- New in flyover.py: `water` (rivers from the relief), `scrim` (text stays readable on light styles), `fog`, style `moss`.
- Italian villages: tiles `overview`, ids `it-deep-barolo-...`. These are whole villages, not the vineyard zone: say so.
- For "can you spot it" the answer must have the same colour as its neighbours until the reveal.
- The place looks better in the middle when the camera target lies a little beyond it: the title needs the top third.
- Sources: La Grande Rue: atlas_note, https://en.wikipedia.org/wiki/La_Grande_Rue, https://worldoffinewine.com/?p=19869 (tax is only the reported reason). Château-Grillet: https://chateau-grillet.com/en/the-estate/, https://www.vins-rhone.com/en/cotes-du-rhone-cru-aoc-chateau-grillet. Barolo zone: disciplinare art. 3 and 10, https://www.regione.piemonte.it/web/media/6424/download. Calmont: details-de.json (mean slope 35.9, tenth steepest part 51.6 degrees), https://www.winesofgermany.com/our-regions/highlight-of-wine-culture/159/der-calmont, https://www.kuladig.de/Objektansicht/Drucken/KLD-265553. Other pages give 60%, 70% or 68 degrees as the maximum: do not quote those.

## 2026-12-31
- Early (under 48 hours): the why story (La Grande Rue) is far ahead, 9,104 views and 42.5% skip rate; the search and guess hooks stay at 1,300 to 1,700 views. Barolo at 16:30 got only 104 views: watch if it is the slot.
- New in flyover.py: `paths` (a line that grows over the ground), `dx` on labels (name beside the dot), `dem` 12 and `far` for a camera 100 km high and more. A bearing that passes north goes on past 360 (350, 362, 374), else the camera turns the long way round.
- Region flight: Florence to Siena fits between title and foot line with km 60, dem 12, far 150000, distance 150 to 180 km. The Chianti Classico outline is made of whole communes: say so.
- trial.py: a line list that is too long can lose a line on screen; rooster-border voice files were played 6% faster (ffmpeg atempo 1.06) to stay under 16 s.
- Sources. Clos de Tart: atlas_note, https://en.wikipedia.org/wiki/Clos_de_Tart, https://www.burgundy-report.com/burgundy-report-extra/03-2006/profile-domaine-clos-de-tart-morey-st-denis/ and wein-plus (four owners). Nuits: atlas_note, https://insideburgundy.com/overview/domaine-henri-gouges and https://www.matthewsworldofwineanddrink.com/france-1/nuits-st-georges (his reason is only reported; other pages name trade and tax). Chablis: atlas_note, study.json. Rooster: https://www.chianticlassico.com/en/trademark/the-legend-of-the-black-rooster/, https://www.winescholarguild.com/blog/legend-chianti-black-rooster-gallo-nero (12 km or 12 miles from Siena: do not quote). Hermitage: https://www.vins-rhone.com/en/cotes-du-rhone-cru-aoc-hermitage, https://www.wikiwand.com/en/articles/Hermitage_AOC (a legend).
