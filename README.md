# Forma

A web application for personal finance tracking and visualization, built with vanilla HTML, CSS, and JavaScript.

## Project Structure

- `index.html` — Main entry point and layout
- `README.md` — Project overview, setup, and usage guide
- `src/styles.css` — Application styling
- `src/state.js` — Application state management
- `src/finance.js` — Financial calculations and logic
- `src/chart.js` — Chart rendering and data visualization
- `src/app.js` — Core application initialization and UI wiring
- `tests/finance.test.mjs` — Unit tests for financial logic

## How to Use

### 1. Download and Extract the Files

1. Download `forma-github-ready.zip` (or download/clone the repository from GitHub) to your computer.
2. Extract the `.zip` archive into a folder named `forma`.
3. Open the `forma` folder and verify that `index.html` and `README.md` are at the top level alongside the `src` and `tests` folders.

### 2. Open and Use the App

Forma runs directly in the browser without a build step:

- **Direct open:** Double-click `index.html` (or drag it into a browser window) to open it in Chrome, Edge, Safari, or Firefox.
- **Local static server (recommended when editing):** Open a terminal in your `forma` folder and run a local server (such as `npx serve` or `python3 -m http.server`, or use a live server extension in your editor), then open the local address shown in your terminal.
- Use the interface in your browser to enter, view, and explore your personal finance data and charts.

### 3. Run the Unit Tests (Optional)

1. Ensure [Node.js](https://nodejs.org/) is installed.
2. Open a terminal in your `forma` folder.
3. Run the test suite:

```bash
node --test tests/finance.test.mjs
```
````[cite: 1]

<FollowUp label="Want me to add GitHub Pages deployment steps to this README?" query="Yes, add GitHub Pages deployment steps to the README.md for Forma."/>
