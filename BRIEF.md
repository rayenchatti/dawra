# Brief: mleoui

- **Type**: full restaurant site (F), with a builder (A) as its signature moment. The builder is one part, not the whole product.
- **For whom, and on which device**: hungry people ordering in Tunisia, on a phone. Test phone: Rayen's iPhone 13 Pro (390 x 844). First use: a demo to show restaurants.
- **What the visitor does, in one sentence**: discovers the restaurant, then orders: from the menu in a few taps, or by building their own mleoui by hand.
- **"It's the site where you ___"**: roll your own mleoui (the moment people tell others about).
- **What happens at the end**: one basket for menu items and built mleouis, then an order ticket. In the demo nothing is really sent.
- **Real content we have**: 3D model of the finished mleoui. No restaurant yet, so no real logo, name or prices.
- **Look**: real food, hard sunlight, deep blue, big short words. See `style/style-frame.png` (proposal).
- **Never**: cartoon food, a menu list with a 3D picture next to it, English slogans
- **Languages**: French with Tunisian words (proposal)
- **Budget and deadline**: free tools only until Rayen says otherwise; no deadline given
- **Limits changed from CLAUDE.md**: none

## Ingredients, from real menus
Glovo, read 2026-12-17: Crunchy Saltnia (Sfax), Mexicano (Sfax), Chaneb Plus Sahloul (Sousse). K zed (Tunis) sells no mlewi.

| Ingredient | Crunchy | Mexicano | Chaneb |
|---|---|---|---|
| Thon | yes | yes | yes |
| Omelette or oeuf | yes | yes | yes |
| Fromage or mozzarella | yes | yes | yes |
| Escalope | yes | yes | yes |
| Salami | yes | yes | yes |
| Harissa | yes | yes | |
| Salade mechouia | yes | yes | |
| Oignons | yes | yes | |
| Frites | yes | | yes |
| Jambon | yes | | yes |
| Chawarma, kebab, cordon bleu | yes | yes | |
| Olives, mayonnaise, sauce algerienne | yes | | |

Mlewi prices on these menus run from 4,700 to 16,900 DT (Glovo writes 4,700 for 4.7 dinars). They belong to those restaurants: our demo prices are our own samples and marked as samples.

**First version, 10 ingredients (proposal):** harissa, salade mechouia, thon, omelette, fromage, escalope, salami, frites, oignons, olives.

## Open questions
- Approve the whole-site plan (Gate 1, second half)
- A real restaurant, or an invented one for the demo? Decides name, menu, photos, address
- Look: approve the style frame?
- Food realism: scan real food with the iPhone, or keep models made in Blender?

## Decisions (date, what, who)
- 2026-12-16: the example product is a mleoui (Rayen). Tapping moves an ingredient to the preparation table (Rayen).
- 2026-12-20: no olives, people in Tunisia do not really put them in mlewi (Rayen). Chawarma takes their place on the table; the Classique and the Thon recipe get onions instead.
- 2026-12-17: ingredients come from real Glovo menus (Rayen). Claude suggests the references (Rayen).
- 2026-12-17: the first model looked too much like a game; food must look real (Rayen).
- 2026-12-17: the purpose is a full restaurant site; the builder is one part of the experience (Rayen).
- 2026-12-17: the builder storyboard is approved (Rayen).

## The restaurant (2026-12-17)
Rayen: "Fake restaurant, but make it as real as possible. So the site demo should look like a real finished one."
- Name: **Dawra** (proposal, my choice). One web search found no restaurant with this name in Tunis; maps and social media not checked.
- All content lives in `src/content/restaurant.ts`: house mlewis, sides, drinks, hours, address. Everything in it is invented.
- Prices: invented, kept inside the 4.7 to 16.9 DT range read on real menus. House recipes cost the same as building them by hand.
- Stays out: fake reviews, awards, a real business's address, a phone number that could ring someone.
- One small footer line says the restaurant is fictional. No order is sent anywhere.

## Grey-box of the builder (2026-12-17), waiting for Gate 2
Built: tapping, ten arrivals, 8 portions, undo, roll by finger or button, cut with only the chosen ingredients, basket, "Le même" / "Un autre".
Simplified for now: the mlewi flies off instead of being wrapped in paper; the cut shows plain lumps; no bell yet (it belongs to sending the whole order).
- 2026-12-17: Rayen tried it and said the rolling feels right. He asked for cooking before the cut: added (hot plate, two sides). He has not tried the cooking yet. Realistic browning and steam belong to the final look.
- 2026-12-17: Rayen rejected the blue look. He wants a 3D-driven site, real textures, a unique and mind-blowing scroll, and ingredients as real as possible, "not like a retro game". New proposal in `JOURNEY.md`.
- 2026-12-17: Rayen accepted the ten 3D ingredients and the mlewi (escalope and omelette rebuilt on his request) and asked for the new storyboard. `STORYBOARD.md` version 3 replaces `JOURNEY.md`. Not approved yet.
- 2026-12-17: Rayen approved storyboard version 3 (Gate 1).
- 2026-12-17: Gate 2 approved by Rayen on condition of a slower scroll (done the same day). Next: the look.

- 2026-12-17, Look, first version: real food, real bread browning on steel, marble table, own filling in the cut (salami in strips), red world for the finished mlewi. Waiting for Rayen's opinion. Still stand-ins: lettering, Arabic logo, menu without pictures, no order form.
