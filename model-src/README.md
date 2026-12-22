# How the mleoui model is made
1. `python bread_texture.py` paints the bread (needs numpy, scipy, pillow)
2. `blender -b -P build.py -- build` builds and bakes the model (about 40 s)
3. `blender -b -P render.py -- build/mleoui.glb build` makes test pictures
4. `npm run model` from the studio, twice: `--name mleoui --texture 2048` and `--name mleoui-phone --texture 1024`, with `--max-triangles 32000`

`shape.py` holds the size and the number of turns. The bread is one flat sheet rolled by a formula, so the same sheet can be drawn flat and rolled up on screen.
Look at it: `npm run dev`, then `/viewer.html`.
