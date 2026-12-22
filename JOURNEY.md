> REPLACED 2026-12-17 by STORYBOARD.md version 3. Kept for history only.

# The scroll journey, version 2

Status: PROPOSAL, 2026-12-17, after Rayen chose Fire Club as his reference (real-looking ingredients, animation, structure). Nothing built. Version 1 is kept below.

## What changed
Fire Club's food is pictures, not 3D models. So ours starts from real-looking pictures too, instead of food drawn by code.
- Each ingredient is one picture with a transparent background, at its own depth in a real 3D space. It can float, turn slightly, cast a shadow and react to the finger.
- The same pictures fill the bread in the builder, which is seen from above, so the scroll and the builder match.
- The bread stays the working 3D sheet, dressed with a real photo of mlewi bread, because it must follow the finger.

## Opening, pinned, about 7 screens
| Scroll | On screen | What happens | Text |
|---|---|---|---|
| 0-10% | A cut mlewi, steaming, on near-black | Steam only | "Dawra" |
| 10-30% | It opens | The two halves close, the bread unrolls towards you, the filling lifts out | "Rien à / cacher" |
| 30-55% | Ingredients float above the open bread, in layers | Each one arrives with its name; they drift slightly as you scroll | Harissa, thon, omelette, fromage, frites, olives |
| 55-70% | **The roll closes over you** | Everything falls back in, the camera drops into the bread and it rolls shut around the screen | Nothing |
| 70-85% | Out on the hot plate | Sizzles, flips, browns | "Sur la plaque" |
| 85-100% | The knife, then the cut turned to you | Halves open, steam | "Maintenant, roule le tien" + button to the builder |

The roll is ours: a burger can only be stacked, a mlewi can close around you.

## Page after the opening
Builder, house mlewis (cards), the craft (dough, plate, close-up), "Ce qu'il y a dedans" (list beside the separated mlewi), menu, the restaurant. "Commander" always on screen.

## Not copied from Fire Club
Its pictures, name, words, sunburst and yellow/red/black. Our colours get chosen from the real pictures once we have them.

## Test before building
Two pictures (see `PICTURES.md`). Put together on the iPhone: one floating layer scene and one roll. If it does not look real there, stop.

## Open points
- Free video makers mostly add a watermark or forbid commercial use, so the plan needs pictures only. A video would only be for the plate and the cut, if pictures are not enough.
- Pictures made by AI: say so in `licences.json`, and check the maker's terms before a real restaurant uses them.

---

# Version 1: "You are inside the mlewi" (replaced)

Status: PROPOSAL, 2026-12-17. Nothing built. Waiting for Rayen (Gate 1 for the whole site).
Replaces the blue look, which Rayen rejected: "the site should be 3d driven site with real textures and elements, the scrolling experience should be unique and mind blowing, the ingredients also should look as real as possible not like a retro game".

## Idea
The page is the dough. You scroll across one huge mlewi, close enough for an olive to be taller than you. Then the ground rolls up around you, cooks, and is cut open, and you come out into the restaurant with the mlewi in front of you.
It only works for a rolled bread, and for a place called Dawra ("a turn", meaning to be confirmed by Rayen).

## Style: realistic
- A small street kitchen at night. Black steel hot plate, worn tiles, floured marble. Light: the flame and one warm lamp.
- Colour comes from the food only. Text in flour white, one accent: harissa red.
- No flat colour background, no plain grey or plastic surfaces, no invented shapes for food.

## Beats (one pinned scene, about 10 screens of scroll; scrolling back plays it backwards)
| Scroll | On screen | Camera | Motion and change | Light and sound | Text |
|---|---|---|---|---|---|
| 0-8% | Dark kitchen, a ball of dough on floured marble | Low, still, 50 cm away | Flour settles slowly | A flame lights and shows the place, short gas sound if sound is on | "Dawra" |
| 8-20% | The dough | Rises to straight above, then down to it | Stretches into a thin sheet until it fills the screen | Lamp light shows through the thin dough | "Une pâte, étirée à la commande" |
| 20-48% | The bread as a landscape | Flies forward 3 cm above it | Harissa runs ahead like a river; omelette folds down like a blanket; fries land like beams; olives roll past; one at a time, each with its own stop | Warm low light, long shadows, steam | One ingredient name per stop |
| 48-62% | **The roll.** The horizon lifts and curls over you | Stays level while the world turns once | The bread closes overhead: a spiral tunnel with the filling around you | Goes dark, light only from the far end | Nothing |
| 62-74% | Inside, on the hot plate | Slow drift forward | Toasted patches appear through the bread, one side then the other | Orange glow from below, then from above; sizzling | "Sur la plaque" |
| 74-82% | The cut | Still, then pulled back fast | A blade comes down in front of you, the world opens in two | White light through the gap | Nothing |
| 82-100% | The same mlewi, cut, steaming, on paper in the restaurant | Leaves through the cut and settles in front of it | Steam, cheese gives way slightly | The kitchen again, fully lit | "Maintenant, roule le tien" + buttons |

**Key moment:** 55%, the horizon closing over your head.
After it: house mlewis, the builder (already working, gets the same real look), menu, basket, the restaurant.

## Rules
- "Commander" and "Menu" are on screen from the first second. Nobody has to watch the journey.
- Phone first (iPhone 13 Pro). Reduced motion and no 3D: the same story as seven still pictures with text.

## Where real-looking food comes from
Drawing food by code is what made it look like a game. Real surfaces have to come from real food.
1. **Scans and photos of a real mlewi and its ingredients, taken with Rayen's iPhone.** Best result, and ours to use. KIRI Engine's own pricing page lists GLB export on the free plan, 150 photos per scan. Not tested by us yet.
2. Poly Haven (CC0): a real onion, marble, tiles, metal, night lighting. No mlewi, fries, olives, tuna, omelette or escalope.
3. Paid scans, only if 1 fails. Free only, unless Rayen says otherwise.

| Scan in 3D (walk around it) | Photo from straight above |
|---|---|
| Whole cooked mlewi, cut half, omelette, piece of escalope, a few fries, one olive | Open bread, harissa, mechouia, tuna, cheese, onions, salami |

## Order of work
1. **Realism test first**: one scanned mlewi and two ingredients, real light, on the iPhone. If it does not look real there, stop and change the method before building more.
2. New style frame from those scans. Rayen approves the look.
3. Grey-box of the journey. Rayen approves the feel.
4. Real look everywhere, builder included.

## Open risk
Real-time 3D this close to food may not stay sharp and smooth on a phone. Fallback for the journey only: frames rendered in advance in Blender and played by the scroll. The builder stays live 3D either way. The realism test decides.
