# Immersive Corridor Portfolio

A standalone React + Vite + Tailwind CSS + Three.js portfolio experience for the IS-373 knowledge museum. The existing museum remains available at `/`; the corridor portfolio is served at `/portfolio/` after a build.

## Run the corridor in development

```bash
cd portfolio
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173/portfolio/`). The app uses sample project content from `src/projects.js` so the corridor works independently of the knowledge API.

## Build and serve through the existing Node app

```bash
cd portfolio
npm install
npm run build
cd ..
npm start
```

Then visit `http://localhost:8000/portfolio/`. Vite emits the optimized build to `public/portfolio`; the existing server safely serves that directory without changing the existing museum or API routes.

## Interaction

- Scroll / touch to travel forward or backward through the corridor.
- Click the depth markers to jump to a project's position.
- Select any project frame to pause the camera and open its details; press `Esc` or use the close control to resume.
- Use `[ 2D INDEX VIEW ]` for a screen-reader and low-power friendly project list.
- Arrow keys move the page through the corridor; project cards in the index are keyboard-operable buttons.
