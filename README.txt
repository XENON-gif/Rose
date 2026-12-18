PARTICLE ROSE — RECREATION

Files:
- index.html   Entry page
- style.css    Full-screen black canvas styling
- script.js    Three.js particle rose and animation

Run:
1. Extract the ZIP.
2. Open the folder in VS Code.
3. Start a local server (recommended: VS Code Live Server).
4. Open index.html through the local server.

The project loads Three.js from jsDelivr, so an internet connection is needed.
It is responsive and supports desktop mouse and mobile touch input.

Note: This is a procedural recreation based on the uploaded 10-second reference video. The original source code was not available, so exact source-level or pixel-perfect equivalence cannot be guaranteed.


VISIBILITY FIX:
This build increases particle point size and corrects the point-core shader falloff so particles remain visible on desktop and mobile screens.


CORS FIX:
The script is now a classic (non-module) script using the Three.js global build (r159), so index.html works by double-click (file://) as well as via a local server.

SHADER FIX:
Added the missing 'uniform float uPixelRatio;' declaration in the vertex shader (ShaderMaterial does not auto-declare custom uniforms). Without it the shader failed to compile and the canvas stayed black.
