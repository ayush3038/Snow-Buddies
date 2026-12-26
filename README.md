# Snow Buddies

A simple two-player winter snow game played side by side on two devices, **inspired by the snow theme on Claude's home page**.

## How to Play

1. Open `index.html` via a local or static web server.
2. Share the room code (or invite link) with your friend.
3. Choose **Left** or **Right** to match where you are sitting.
4. **Play together:**
   - **Sweep** snow left and right with your pointer or finger.
   - **Roll** slowly along the snow to grow a snowball (pause and resume hovering to keep growing the same snowball).
   - **Scoop & Throw** snowballs onto your friend's screen.
   - **Stack 3** snowballs to build a snowman.
   - Switch between **Day** and **Night** mode anytime from the menu or HUD.

## Project Structure

- `index.html` — Entry point, menu, and HUD
- `styles.css` — Glassmorphic UI styling with day/night theme variables
- `favicon.svg` — Snowman face favicon
- `js/main.js` — Game loop, pointer controls, and HUD wiring
- `js/net.js` — Peer-to-peer room connection via PeerJS
- `js/physics.js` — Snow ground heightfield, stacking, and collisions
- `js/render.js` — Canvas rendering for sky, snow, snowballs, and snowmen
- `js/audio.js` — Procedural Web Audio sound effects

## Running Locally

```sh
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
