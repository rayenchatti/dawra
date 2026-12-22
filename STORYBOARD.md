# Storyboard: Dawra (mleoui)

Status: **version 3, APPROVED by Rayen 2026-12-17 (Gate 1).** Grey-box of parts 1 and 2 joined to the builder: built 2026-12-17, waiting for Rayen on his iPhone (Gate 2).
Pictures: `style/board-1-opening.jpg`, `style/board-2-builder.jpg`, `style/board-3-rest.jpg`, `style/board-desktop.png`. Made with our own 3D food. Lettering, spacing and sizes are stand-ins.

## The idea in one sentence
**The scroll unmakes a mlewi, then you make yours by hand.**
It starts finished and cut. Scrolling closes it, unrolls it and lifts the ingredients out, until only an empty bread is left. That empty bread IS the builder. Everything that was undone, you now do forwards: fill, roll, cook, cut.
Why it is ours: it only works with a rolled bread, and "Dawra" means a turn. Everything here rolls: the mlewis roll in, the bread unrolls, the visitor rolls.

## Style: realistic food on flat colour and real surfaces
- Food: the ten ingredients and the mlewi Rayen accepted. Nothing else floats.
- Surfaces: floured marble (making), black steel hot plate (cooking, the place). One warm main light from the top left, soft shadows.
- Colours come from the food: harissa red #8E1F12, mechouia green #4F5A1E, salami pink #E9A3A8, red onion #4B1B38, flour #FFF1DE, dark crust #2B1710.
- Lettering: one heavy condensed face for big words, one plain face for the rest, دورة beside the name. Final fonts: free, with a licence line.
- Never: blue table, gradients, glow, glass cards, pieces floating without belonging to the dish.

## The page
| # | Part | Length on a phone | 3D |
|---|---|---|---|
| 1 | Opening: swipe between four house mlewis | 1 screen | live |
| 2 | The unmaking | about 4 screens of scroll, held in place | live |
| 3 | The builder | 1 screen, opens full screen when started | live |
| 4 | The menu | as long as the list | small pictures made from the models |
| 5 | The place | 1 screen | live, very light |
| 6 | Basket, order, ticket | opens over the page | no |

Always on screen: Menu and Panier with its count. Someone hungry can order in three taps from the first second and never has to watch anything.

## 1. Opening: four mlewis, four worlds
| Moment | On screen | Visitor does | Answer | Text |
|---|---|---|---|---|
| Arrival | The Classique stands on harissa red, cut side up, its name huge behind it, its own ingredients in front and behind | Nothing | It rolls in from the right and settles, 0.8 s. The edge of the next one shows | "Classique", its ingredients, "Ajouter, 9 DT", "Modifier" |
| Swipe | The mlewi **rolls** away like a real roll, the next rolls in, and the colour unrolls behind it with a slanted edge | Swipes, or taps a dot | Follows the finger. Let go: 0.5 s. Colour, word, ingredients and price change together | Marsa (green), Houma (pink), Double (onion) |
| Touch | The mlewi | Taps or drags it | Turns under the finger and comes back | |
| Order | | Taps Ajouter | It drops into the basket, the count jumps | |
| Modify | | Taps Modifier | Goes straight to the builder, already filled with this recipe | |

Nothing turns by itself. The only movement without a touch is the arrival.

### 1b. Opening v2: the belt (proposed 2026-12-18, after the Sushi Verse reel; waiting for Rayen's OK)
Why: only one mlewi showed at a time, so the range was hidden. The reel keeps the dish in focus big and its neighbours visible, smaller, at the edges.

| Moment | On screen | Visitor does | Answer | Text |
|---|---|---|---|---|
| Line-up (0 to 1.5 s) | The four mlewis, each in its Dawra bag, stand side by side across the screen at half size on Dawra red, slightly staggered in height | Nothing (a tap skips it) | They drop in one after another, 0.12 s apart, with a small bounce | Giant word behind: "NOS MLEWIS" |
| Into focus (1.5 to 2.3 s) | The Classique grows into the centre; the others slide out to the sides | Nothing | 0.8 s, power3.out. The red changes to the Classique's red, the giant word becomes "CLASSIQUE", its loose ingredients come in | "Classique", ingredients, "Ajouter, 9 DT", "Modifier" |
| At rest | Classique big in the centre. The Double Dawra (left) and the Marsa (right) stand at the edges at 55 % size, set back, half cut off by the screen | Nothing | Still. Only the front one has loose ingredients around it | Dots and "Glisse ›" as now |
| Swipe | The whole belt slides: the Marsa grows into the centre while the Classique shrinks to the left edge, the Houma appears on the right | Swipes, taps a dot, or **taps a neighbour** | Follows the finger. Let go: 0.5 s. Colour, word, ingredients and price change together, as now | Same as now |
| Scroll | The front one is unwrapped and lies down as now; the neighbours slide off the sides in the first 5 % of the scroll | Scrolls | As now, then the glide to the table | As now |

Details:
- Neighbours: same model as the front one but the light bread (1,800 triangles), no shadow, no loose pieces. Target: under 70k triangles on the phone.
- Wide screens: two neighbours on each side, at 55 % and 35 % size.
- The swipe hint stays, but the visible neighbours already say "there is more".
- Reduced motion: no line-up. The page starts at rest, and swipes change without sliding.
- No new text claims. "NOS MLEWIS" is a heading.

## 2. The unmaking (the scroll moment)
It uses the mlewi chosen in the opening, so there are four versions with the same code. Scrolling back plays it backwards.

| Scroll | On screen | Camera | What moves | Text |
|---|---|---|---|---|
| 0 to 12% | The colour slides away like a cloth, floured marble underneath | From the front to above, 55 degrees | The second half arrives, the cut closes, the mlewi lies down | "On te le défait" |
| 12 to 25% | Whole mlewi on marble | Slowly closer | Toasted spots fade to pale bread, steam goes back in | |
| 25 to 50% | **The bread unrolls towards you** | Follows the roll, low, 35 degrees | One real roll opening, the filling appears behind it | "Rien de caché" |
| 50 to 82% | The ingredients rise one by one above the bread, top one first | Comes level with them | Each lifts, half turns and holds. Its name lands beside it, left then right | Name of each ingredient |
| 82 to 95% | They glide down into their bowls, the other ingredients join them | Back to above | Ten bowls in two rows, in thumb reach | |
| 95 to 100% | An empty bread, filling the width | Still | Stops dead. Silence | **"À toi"**, button "Roule le tien" |

**Key moment:** 50%, the bread fully open with everything on it.
Scrolling past without starting simply goes on to the menu.

## 3. The builder (approved by Rayen 2026-12-17, steps unchanged)

Whole visit: under 60 seconds. Texts are in French with Tunisian words, to be corrected by Rayen.

| # | Moment | On screen | Visitor does | Answer (movement, sound, time) | Camera and light | Text |
|---|---|---|---|---|---|---|
| 1 | Arrival | **New:** floured marble. The empty bread is already there, left by the scroll. Ten small bowls wait below it, in thumb reach | Nothing yet | Bread lands soft with a small slap, 0.6 s. The harissa spoon moves once as an invitation | From above, slightly tilted | "Roule ton mlewi" |
| 2 | First tap | The harissa spoon | Taps harissa | The spoon travels and smears one red curve on the bread, 0.7 s, wet sound | Still | Price line appears: "Harissa" |
| 3 | Filling | Each ingredient lands in its own way | Taps what they want, in any order | Frites scatter, fromage slaps down and softens, omelette flops, thon crumbles, chawarma strips fall softly. 0.4 to 0.6 s each, own sound | Moves a little closer as the bread fills | List and total, live |
| 4 | Changing your mind | The last piece, or any piece on the bread | Taps "Annuler", or taps the piece | It jumps back to its bowl, 0.3 s | Still | Price drops |
| 5 | Too much | Bread is full (8 portions) | Taps one more | The bread edge tries to close, cannot, and falls open again. The piece stays in its bowl | Still | "Ça ferme plus, khouya !" |
| 6 | **The roll** (the moment people remember) | One button replaces the bowls | Taps "Rouler", or swipes up and the bread follows the finger | The sheet rolls over the filling in 1.2 s, presses down once, settles | Lowers to table height | "Rouler" |
| 6b | **The hot plate** (asked by Rayen, 2026-12-17) | A hot plate slides in | Nothing, or taps the mlewi to skip | It hops onto the plate, sizzles and browns underneath, flips, browns the other side, hops back. About 3.5 s | Stays low | "Sur la plaque…" |
| 7 | The cut | Knife mark in the middle | Nothing, or taps to skip | One cut, the halves open, and **your** ingredients show in the cut | Close on the cut end: the style frame | "Roulé par toi" |
| 8 | Into the basket | Your list in the order you built it, example price | Taps "Ajouter au panier" | The paper folds around it and it drops into the basket. The kitchen bell rings later, when the whole order is sent | Follows it, then rests | "C'est emballé" |
| 9 | Again | Empty table, your recipe as a small card | Taps "Le même" or "Un autre" | The ingredients jump back in quickly, 1.5 s | As 1 | |

### Rules of the builder
- Limits: 8 portions in total, 2 of the same. At least 1 ingredient before rolling.
- Undo: always visible until the roll. After the roll, "Rouvrir" opens it again.
- Mistakes and empty states: rolling with nothing inside gives "Il est vide !" and the bowls move once.
- Fast path: three ready-made recipes (Thon, Escalope fromage, Omelette) fill the bread in one tap.
- Sound: prepared while loading, plays after the first tap, mute button always visible.


### What changes from the grey-box
Real food instead of plain shapes, marble instead of the grey table, steel hot plate, the bread browns for real, and the cut shows the chosen ingredients. The result screen takes the colour of the main ingredient and says "Roulé par toi" in the big lettering.

## 4. The menu
Plain and fast, no scroll tricks. House mlewis, "À côté" (frites, salade mechouia, brik), drinks. One tap adds. Mlewis also have "Modifier". Brik and drinks have no 3D model yet: text only until they do.

## 5. The place
The round hot plate seen from above, with mlewis on it. **It glows when Dawra is open and is cold and dark when it is closed**, using the real time. Drag to turn it. Hours, address, "Itinéraire", "Appeler". No invented photos of a kitchen that does not exist.
Footer: DAWRA full width, one small line: fictional restaurant.

## 6. Basket and ticket
One basket for house and built mlewis. Pick-up or delivery, name, phone. "Commander" prints a paper ticket, the kitchen bell rings once. It says clearly that nothing is sent. "Le même" orders your last mlewi again.

## Without 3D, and with reduced motion
- Reduced motion: the opening changes without rolling, the unmaking becomes four still pictures with their texts, the builder shows results without travel.
- No 3D: pictures, the ten buttons with name, count and price, the same basket and ticket.

## Budgets
- First load 1.5 MB: page, one mlewi, the five pieces of the first dish. Everything else loads while the visitor reads.
- 100k triangles on screen: the mlewi is drawn once with shadows, pieces get lighter copies for small sizes. Today's test page shows everything at once and is twice too heavy on purpose.

## Work this needs (in order)
1. **Grey-box of parts 1 and 2 joined to the existing builder**, plain shapes, real timing, on the iPhone. Gate 2: Rayen approves the feel.
2. A bread that rolls and unrolls with the real bread picture, raw and toasted.
3. Four cut faces, one per house mlewi. **In the pictures all four still show the same filling.**
4. Real food in the builder, then menu, place, basket.
5. Sound, speed, checks, real phone.

## Hardest parts, tested first
1. Unrolling that stays smooth under a finger on the iPhone 13 Pro.
2. The hand-over from scroll to builder: no jump, and no feeling of being trapped.
3. The cut showing only what the customer chose, and still looking real.

## Choices I made, to correct
- "Dawra" as "a turn" and the spelling دورة: to be confirmed by Rayen.
- French texts with "tu". House names: Classique, Marsa, Houma, Double.
- About 4 screens for the unmaking.
- Prices, address and hours are invented samples.

## Gate 2 notes (after the grey-box test on a phone)
- 2026-12-17, added while building: after the arrival the red lifts once at the bottom corner, as a sign that something is underneath. A tap on the mlewi turns it once; a sideways drag is the swipe, so it cannot also turn it freely.
- 2026-12-17, Gate 2: Rayen approved the feel on condition that the scroll is slower. Now 7 screens instead of 4.2, and never faster than about 5 s from end to end, however hard the flick.
