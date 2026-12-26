# Forma

Forma is a personal finance tracker I built to help me manage my money and understand where it goes. It lets me organize my finances into different buckets, track monthly budgets and savings goals, and see how my balances could change over time.

## Features

- **Financial calculations:** Handles core figures, summaries, and monthly targets in `src/finance.js`.
- **State management:** Tracks user inputs and saves application data locally using `localStorage` in `src/state.js`.
- **Visualizations:** Renders charts and visual summaries in `src/chart.js`.
- **Interactive UI:** Handles controls, layout, and user interactions across `index.html`, `src/styles.css`, and `src/app.js`.
- **Unit testing:** Includes tests in `tests/finance.test.mjs` to check that the financial logic works as expected.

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

1. Download or clone the repository from GitHub to your computer.
2. If you downloaded a `.zip` archive, extract it into a folder named `forma`.
3. Open the `forma` folder and make sure `index.html` and `README.md` are at the top level, alongside the `src` and `tests` folders.

### 2. Open and Use the App

Forma runs directly in the browser without needing a build step.

- **Direct open:** Double-click `index.html` or drag it into a browser window to open it in Chrome, Edge, Safari, or Firefox.
- **Local static server (recommended when editing):** Open a terminal in your `forma` folder and run a local server (such as `npx serve` or `python3 -m http.server`, or use a live server extension in your editor). Then open the local address shown in your terminal.
- Enter or adjust your figures in the interface to see the updated calculations and charts.

### 3. Run the Unit Tests (Optional)

1. Make sure [Node.js](https://nodejs.org/) is installed.
2. Open a terminal in your `forma` folder.
3. Run the test suite:

```bash
node --test tests/finance.test.mjs
```

## Data & Privacy Note

- **Client-side execution:** Forma runs in your browser and stores data locally using `localStorage`. It does not require a backend server or external database.
- **Disclaimer:** This project is for personal tracking, learning, and visualization. It is not intended to provide professional financial, tax, or investment advice.

## What I Did vs. Where AI Helped

I was responsible for the overall direction of Forma, particularly how the budgeting system works and how financial information is calculated and presented. I used AI to help with implementation, but made the product decisions and reviewed the results against what I wanted the app to do.

- **Financial rules & logic:** Designed the bucket budgeting system, including the 100% allocation rule across Spending, Sinking Funds, and Long-Term Investments. I also worked on monthly rollovers, making sure carried-over balances were not counted as new income, as well as savings goals and projection scenarios.
- **Data & state management:** Defined how data is stored and handled, including starting with a blank state for first-time users, `localStorage` persistence, backup validation and migrations, and undo/redo functionality. I also worked on the unit tests in `tests/finance.test.mjs`.
- **UI & project structure:** Planned the dashboard layout, themes, keyboard shortcuts, and how the code is separated into different modules. AI helped me with the initial UI, CSS, boilerplate, and refining interactions.
- **Testing & debugging:** Tested the app against my requirements, checked edge cases, and worked through bugs and implementation issues instead of relying on generated code without reviewing it.
