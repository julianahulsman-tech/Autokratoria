# The trailer

63 seconds, made with the game itself and filmed by code. No downloaded models, pictures or music.

- `shots.js`: the scenes. Who stands where, where the camera goes, and the words. Change this first.
- `stage.js`: the 3D world. It takes the game's own drawings from `art.js` and stands them on the painted map, with light from behind, glow and a soft blur.
- `temples.js`, `props.js`, `gags.js`: the temples from the front, and everything in the gods' own worlds (thunderbolt, pearl stairs, letter birds, turtle...) and what they do to Pechos, the unluckiest pop of Greece.
- `music.py`: the music and every sound, made from numbers. 120 beats a minute, and the big hits land on the pictures.
- `render.js`: opens the scenes in an invisible browser and saves one picture for each frame.

The match in the "Year 1 to 150" scene is a real one, played by the bots with the game's own rules.

**Make it again** (from this folder; needs Node, Python with numpy, and ffmpeg):

    npm install --no-save three@0.170 opentype.js@1.3.4 playwright
    npx playwright install chromium
    node render.js at 16,20.5,42 look       # just three pictures, to check a change
    node render.js 0 63 frames              # every frame
    python3 music.py music.wav
    ffmpeg -framerate 30 -i frames/f%05d.jpg -i music.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -shortest trailer.mp4

Fonts: Alegreya SC and Rubik, both under the free SIL Open Font License.
