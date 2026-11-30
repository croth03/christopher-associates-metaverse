# Christopher & Associates — A Design Visit

A six-scene, browser-based walk through a fictional design studio in a deliberately grand skyscraper. The site uses lightweight Three.js geometry and a generated art print; it has no server-side services or checkout.

Each scene includes an expandable **Business Idea** note that explains how the setting adapts a real business function to a metaverse environment. The opening screen introduces the project as a virtual storefront for a small custom-design studio.

## Scenes

1. Skyscraper forecourt and entrance
2. Atrium welcome desk and elevator bank
3. Elevator ride to floor 48
4. Design-floor corridor
5. Design office reception and custom-design brief
6. Gallery featuring the **Skyline Bloom** concept print

Use the bottom **Back** and **Continue** controls to move through the presentation. The elevator scene includes a short animated floor count.

## Controls

- Click **Arrive at Headquarters** to begin.
- **WASD** or arrow keys to walk; hold **Shift** to move faster.
- In either camera view, click and drag the 3D scene to look around. The pointer stays free, so the scene arrows and other controls remain clickable.
- Press **V** or use the camera buttons to switch views.
- Walk up to people and doors, then press **E** to interact.
- **Page Up** and **Page Down** also navigate scenes.
- In the final gallery, select **Make My Own Design**, choose a title, direction, and palette, then generate a custom print. Botanical, geometric identity, and celebration each rotate through three distinct compositions as you generate. The gallery description follows the latest generated brief. A fictional $18 download checkout button leads to the elevator-themed outage gag; no payment is collected.

## Run locally

Three.js loads from a pinned jsDelivr import map, so an internet connection is required. Serve this folder over HTTP (ES modules do not load reliably from a `file://` URL). From the workspace root, for example:

```sh
python -m http.server 8000 --directory outputs/christopher-associates
```

Then open `http://localhost:8000/`.

## Publish on GitHub Pages

The project is static and uses relative asset paths, so it can be published from a GitHub repository without a build step. Enable GitHub Pages for the repository's deployment source. The Three.js module and Google Fonts are loaded from external CDNs; copy those into the repository later if the site needs to work offline.

## Artwork

`assets/skyline-bloom-print.png` is the pre-made sample design shown when the gallery first opens. The gallery's design builder creates a personalized poster locally in the browser from the visitor's choices. These concepts are generated with Canvas drawing code, not live AI image generation. The displayed checkout is a fictional interface gag; it does not collect payment or download a paid file.
