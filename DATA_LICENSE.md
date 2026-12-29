# Data licences

The code, the lessons, the questions and the editorial texts are © Open Wine Atlas, all rights reserved (see LICENSE).

The map data is derived from the sources below. Each derived layer keeps the licence of its
source, and anyone who reuses it must give the attribution shown here.

| Layer | Licence | Attribution |
|---|---|---|
| France appellations and dénominations | Licence Ouverte 2.0 | Institut national de l'origine et de la qualité (INAO), Délimitation parcellaire des AOC viticoles, 2026-08-31 |
| Italy, Spain, Germany appellation outlines | CC BY 4.0 | Candiago et al. (2022), A geospatial inventory of regulatory information for wine protected designations of origin in Europe, Scientific Data |
| Italian denominations registered or redrawn since 2022 | CC BY 4.0 | ISTAT municipal boundaries, via openpolis/geojson-italy |
| Spanish denominations registered since 2022 | CC BY 4.0 | © Instituto Geográfico Nacional de España, municipal boundaries via geoBoundaries (Runfola et al. 2020) |
| Vineyard fields of California | Open data of the State of California, no licence text given | California Department of Water Resources (2023). Statewide Crop Mapping, California Natural Resources Agency Open Data, https://data.cnra.ca.gov/dataset/statewide-crop-mapping (mapped by Land IQ). Changed for the atlas: vineyards only, simplified. Field edges are not legal parcel boundaries |
| Wine grape fields of Washington | Open data of the State of Washington, provided as is, without warranty | Washington State Department of Agriculture, Natural Resources Assessment Section, 2025 WSDA Crop Distribution, https://agr.wa.gov/departments/land-and-water/natural-resources/agricultural-land-use (read on 29 December 2026). Changed for the atlas: wine grapes only, simplified |
| Vineyards of Oregon | ODbL 1.0 | © OpenStreetMap contributors (Overpass API, 29 December 2026), `or-vines.pmtiles` |
| United States AVAs established since 2025 | Public domain | Alcohol and Tobacco Tax and Trade Bureau (TTB), AVA Map Explorer |
| Germany Einzellagen and Großlagen | dl-de/by-2-0 | © Landwirtschaftskammer Rheinland-Pfalz |
| Switzerland cantonal outlines | Open use with attribution | Bundesamt für Statistik (BFS), GEOSTAT / swisstopo |
| Wineries on /wineries (`web/data/wineries.pmtiles`, layer `wineries`) | CDLA Permissive 2.0, Apache 2.0, CC0 | Overture Maps Foundation (overturemaps.org), places, release 2026-12-16.0. Changed: wineries only, doubles merged, unlikely entries left out |
| Wineries, Swiss vineyard areas, rivers, lakes | ODbL 1.0 | © OpenStreetMap contributors |
| Country borders | Public domain | Natural Earth |
| United States AVAs | CC0 1.0 | UC Davis Library, AVA Digitizing Project |
| Australia GI outlines | CC BY 4.0 | Geographical Indications of Australia, © Wine Australia (outlines via adynak/WineRegions, published there as CC0) |
| Outlines built from administrative units (Chile, Argentina, South Africa, New Zealand, Brazil, Uruguay, Canada, Mexico, Georgia, Moldova, Ukraine, Armenia, Türkiye, Israel, Lebanon, Serbia, North Macedonia, Montenegro, Bosnia and Herzegovina, Japan, China, India, Tasmania) | Licence of each geoBoundaries layer, shown on every place: CC BY 3.0 IGO, CC BY 4.0, CC BY 2.5, ODbL, CC BY-SA 2.0 (Türkiye, share-alike), OGL-Canada 2.0, PDDL, CC0 or public domain | geoBoundaries gbOpen, Runfola et al. (2020), and the national sources it lists |
| Which units make up each place (`pipeline/world_specs.py`, `pipeline/world/`) and marker positions | © Open Wine Atlas | Compiled from the wine laws and registers cited on each place |
| Editorial vintage chart (`web/data/vintages.json`) and editorial notes (`pipeline/notes/`) | © Open Wine Atlas, all rights reserved | Open Wine Atlas |
| Climate (read live, not stored) | CC BY 4.0 | Open-Meteo, ERA5 / ERA5-Land (Copernicus Climate Change Service) |
| Soil (read live, not stored) | CC BY 4.0 | ISRIC SoilGrids 2.0 |
| Rock of France at 1:50,000 (`web/data/geol-fr.*`, made by `pipeline/fr_geology.py`) | Licence Ouverte 2.0 | BRGM, BD Charm-50, 2019, from the open copy at github.com/zhenprojects/aurima-geologie, turned into tiles of about 26 m |
| Geology (read live, not stored) | CC BY 4.0; Licence Ouverte 2.0; open use with attribution | Macrostrat and the maps it names on each place; BRGM, carte géologique 1/50 000 (France); swisstopo GeoCover (Switzerland) |
| Satellite base map (read live) | CC BY-NC-SA 4.0 | Sentinel-2 cloudless by EOX IT Services; IGN France, swisstopo, IGN España orthophotos |
| Topographic base map (read live) | CC BY-SA | OpenTopoMap, © OpenStreetMap contributors |
| Relief and terrain figures (computed in the browser, not stored) | Open licences of each elevation model | © Mapterhorn and its sources, see https://mapterhorn.com/attribution (IGN, German Länder survey offices, swisstopo, IGN España, Copernicus) |
| Nearest towns and cities (`near_town`, `near_city` in details) | CC BY 4.0 | GeoNames (geonames.org), cities5000 |
| Distance to the sea, rivers and lakes nearby | Public domain | Natural Earth 1:10m |
| Stored terrain figures (`terrain` in details) and records (`web/data/records.json`) | Open licences of each elevation model; the figures CC BY 4.0 | © Mapterhorn and its sources; Open Wine Atlas contributors |
| Community contributions in `contrib/` | CC BY 4.0 | Open Wine Atlas contributors |
| Producers and wines (`web/data/producers.json`, `web/data/wines.json`) | CC BY 4.0 | LWIN by Liv-ex (https://www.liv-ex.com/lwin/). Changed: spirits, beer and retired codes left out, each wine placed on an atlas place by Open Wine Atlas |

Because the OpenStreetMap layers are under ODbL, a database that combines them with other
layers must keep them as separate, clearly attributed layers, as this project does.
