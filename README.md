# Forma

A web application for personal finance tracking and visualization, built with vanilla HTML, CSS, and JavaScript.

## Project Structure

- `index.html` — Main entry point and layout
- `src/styles.css` — Application styling
- `src/state.js` — Application state management
- `src/finance.js` — Financial calculations and logic
- `src/chart.js` — Chart rendering and data visualization
- `src/app.js` — Core application initialization and UI wiring
- `tests/finance.test.mjs` — Unit tests for financial logic

## Getting Started

1. Clone or download the repository and extract the files into a local folder.
2. Open `index.html` in your web browser to run the app locally, or serve the folder using a local static server.

## Running Tests

Run the finance test suite with Node.js:

```bash
node --test tests/finance.test.mjs
