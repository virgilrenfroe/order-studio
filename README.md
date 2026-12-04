# Order Studio

A standalone lesson about transform order, built with plain ES modules and three.js. No backend, build step, binary assets, or project dependencies to install.

## Open locally

From this folder, run any static server, for example:

```sh
npx serve .
```

Open the local URL printed by the server. Internet access is required for the pinned three.js module imports from jsDelivr. Opening index.html with file:// is not supported by module loading in all browsers.

## Use

Drag Translate, Rotate, and Scale to change the product, or use the arrow buttons on each chip. Products apply right to left. The sliders change the shared translation, rotation, and scale. The arm and cards receive the same root product.

The matrix readout is the root product. The final tip position also includes the display placement, four-link hierarchy, and joint transforms. Each joint has a fixed rest bend; wiggle adds a local X rotation. Breathe modulates the scale matrix and twist modulates the rotation matrix. These motions are matrices. Blink changes colour, and sparks are particles.

Compare shows the current product and its two cyclic permutations, with orange, lime, and lavender trails. It shows three orders out of the possible permutations. All three share slider values and animation time. Their positions and uniform display scale separate them for inspection.

Drag the scene to orbit. Scroll or pinch to zoom. Controls collapse on desktop and occupy a bottom sheet on narrow screens. Shuffle chooses bounded values and a different order. Reset restores the initial controls and animation phase. PNG exports the current scene with a product, position, and effect captions. Share writes settings into ?d= and copies the link when clipboard access is available; otherwise a selectable link is shown. Camera, animation phase, and particle history are not serialized.

Reduced-motion preference starts playback paused and pauses it when the preference changes. Play explicitly starts motion. Rendering stops while the tab is hidden. WebGL failure shows a message while the numerical matrix controls remain usable. The render pixel ratio is capped at two.

## Licenses

Original project code: MIT. Permission is granted, free of charge, to use, copy, modify, merge, publish, distribute, sublicense, and/or sell this software, provided this permission notice is included. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.

External library: three.js 0.170.0, including OrbitControls, MIT. Imports are pinned to jsDelivr in index.html. No other libraries, fonts, textures, or external assets are used.
