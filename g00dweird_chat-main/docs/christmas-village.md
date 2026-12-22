# Christmas Village

Open `/christmas-lab` to preview the same scene that runs in `/r/christmas`. The lab works without a chat login. Changes in the lab last until the page reloads. To keep a setting in the room, update `DEFAULTS` in [village.js](../frontend/src/worlds/christmas/village.js).

The default room uses 192% branch sway, 199% river current and 179% snowfall. The lighting sliders set the base levels and the moon's starting position. Over 89 seconds the village lights run through three different fades, reaching 300% twice and going fully dark for two or three seconds at a time. The moonlight peaks during those rests and dims during the bright spells. The moon travels from left to right every three minutes. The aurora moves independently.

## Working with the layers

- Use **Layers** to hide parts or **Solo** to inspect one group. For example, solo **Village firs**, then toggle the six branch thumbnails from the lowest bough to the crown.
- The eight village firs and two foreground firs use six transparent sprites each. In `VILLAGE_FIRS` and `RIVERSIDE_FIRS`, each entry gives the trunk center, crown height from the top of the scene, width, height and wind phase. In `BOUGHS`, the vertical offset and height are fractions of the tree height. The shader pins the center column of each tier and flexes the ends. The decorated tree has its own twinkling lights and separate artwork.
- `COTTAGES` holds the window, lamp and chimney coordinates for both sides of the square. All positions use a 1254 × 1254 canvas with its origin at the upper left. Avatar positions use the app's 1000 × 500 stage.
- [paintVillage.js](../frontend/src/worlds/christmas/paintVillage.js) sets the drawing order, placement and local lighting. The river sits underneath the bank mask and the bridge. The water samples the same crescent texture and position as the sky. The current breaks its silver reflection into horizontal ripples. The gold streaks follow the village lights. Hiding the moon also removes its reflection.
- [shaders.js](../frontend/src/worlds/christmas/shaders.js) handles the moving aurora, ripples, reflected moonlight, flicker and bending. The renderer accumulates linear light in an RGBA16F buffer, applies exposure in stops and rolls off highlights for an ordinary display. The lab and chat both use a still frame when WebGL 2 or floating-point color attachments are unavailable.

[Layer PNGs](../frontend/public/assets/christmas/) · [Static scene](../frontend/public/worlds/christmas.png) · [Icon](../frontend/public/assets/world-icons/christmas.png) · [Built-in imagegen prompts](../reports/christmas/art-prompts.json)
