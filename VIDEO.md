# Dawra: LinkedIn showcase video (plan, waiting for Rayen's approval)

## What it is for
A short post that shows the demo working as a real product: a mlewi shop where the customer builds and orders in 3D.
It must say plainly that Dawra is a fictional restaurant and a concept demo.

**Filmed again 20 December 2026** with the new opening, the sauce bottles and chawarma (no olives). Filled with harissa, mayonnaise, chawarma, fromage, oignons. Sound: the site's own. The film and sound are made by `video/film.mjs`, `video/compose.py` and `video/audio.py`.

Encode with standard colours, or LinkedIn's preview shows them too dark (found 20 December 2026):
`ffmpeg -framerate 30 -i comp/%05d.jpg -i dawra.wav -vf "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709" -c:v libx264 -crf 19 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -shortest -movflags +faststart dawra-linkedin.mp4`

## Format
- 1080 × 1350 (4:5): the tallest a video gets in the LinkedIn feed on a phone.
- The site plays inside a plain phone shape (a rounded dark frame, no real phone brand), centred, on Dawra's red.
- One short caption per beat, above the phone, in English (LinkedIn audience). The site itself stays in French.
- 30 frames per second, about 45 seconds, MP4 (H.264), under 30 MB.
- Captured frame by frame with the page clock stopped between frames: every frame sharp and smooth, whatever the laptop's speed. Not a screen recording.

## Beats
| Time | On the phone | Caption |
|---|---|---|
| 0–4 s | Opening: the Classique in its Dawra paper bag, ingredients around it, the big word | **A mlewi shop, built in 3D** |
| 4–8 s | Swipe: Classique → Marsa → Houma, the colour and word change with each | **Swipe through the house mlewis** |
| 8–14 s | Scroll: the bag slides off, the mlewi lies down, unrolls, the ingredients rise apart with their names | **Scroll, and it opens up** |
| 14–17 s | Tap "Modifier": straight into the builder | **Or make your own** |
| 17–19 s | Empty bread, "− 2 mlewis +" set to 2 | **Order several at once** |
| 19–25 s | Tap harissa (spreads over the bread), mechouia, tuna, cheese, olives | **Tap to fill it** |
| 25–28 s | Drag up: it rolls under the finger, slides to the plate; "Le même" for the second, roll | **Roll it with your finger** |
| 28–34 s | Steel plate slides in, steam, both brown, flip, knife cuts | **Cooked, flipped, cut** |
| 34–37 s | Red screen "ROULÉS PAR TOI", the halves stand up | (no caption, let it breathe) |
| 37–42 s | Ajouter → Panier → Commander → name → the ticket prints | **Straight to the kitchen** |
| 42–45 s | End card | **Dawra · concept demo, fictional restaurant** + built with React Three Fiber, three.js, GSAP |

A visible finger dot (a soft circle) shows every tap and drag, so viewers see it is touched, not played back.

## Sound
LinkedIn plays muted by default. Option A: no sound. Option B: the site's own sounds (roll, sizzle, knife, printer), generated offline from the same code and laid on the frames.
No music unless Rayen supplies a track he has the right to use.

**Music added 20 December 2026** (Rayen found the video too calm): "Gimme that Groove!" by Michael Ramir C., Mixkit Stock Music Free License, see `video/music/LICENCE.txt`.
Order: `audio.py` makes dawra.wav, `ffmpeg -i gimme-that-groove.mp3 -ar 48000 -ac 2 music.wav`, then `mix.py` makes mix.wav, then `volume=4.2dB,alimiter=limit=0.78:attack=2:release=60:level=false`. The last film frame is held 27 frames before the end card, so the song's final hit lands on the card.

## Not in the video
Rayen's private photos, any real restaurant's name or logo, invented reviews or numbers.

## Open questions for Rayen
1. Your name or LinkedIn handle on the end card, or nothing?
2. Sound: none, or the site's own sounds?
3. Captions in English (as above) or French?
