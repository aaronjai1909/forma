# Forma

Forma is a personal finance tracker I built to help me organize my money, manage budgets, and keep track of savings goals.

## Features

- **Budgeting:** Organize money into Spending, Sinking Funds, and Long-Term Investments.
- **Financial tracking:** Monitor income, expenses, balances, and monthly budgets.
- **Savings goals:** Set goals and track your progress.
- **Projections:** Explore how your finances could change over time.
- **Data persistence:** Saves your data locally using `localStorage`.
- **Unit testing:** Tests core financial logic in `tests/finance.test.mjs`.

## Getting Started

### 1. Open Forma

Download or clone the repository, extract the files if needed, and open `index.html` in your browser.

No build step or account is required.

### 2. Set Up Your Budget

If you're using Forma for the first time, start by organizing your money into buckets.

- **Spending:** Money for everyday expenses.
- **Sinking Funds:** Money set aside for planned or occasional expenses.
- **Long-Term Investments:** Money allocated toward longer-term financial goals.

Set your allocation rules so they add up to 100%.

### 3. Add Your Finances

Enter your starting figures and begin recording your income and expenses. Keep your balances and allocations updated so your dashboard reflects your current finances.

### 4. Set Your Goals

Create savings goals and use the projections to see how your progress could look over time.

### 5. Keep Track

Check your dashboard regularly to see where your money is going and whether your budget is still on track.

## Running Locally

Forma runs directly in the browser.

- **Direct open:** Double-click `index.html` or open it in your browser.
- **Local server (recommended when editing):** Open a terminal in your `forma` folder and run `npx serve` or `python3 -m http.server`.

## Running Tests

Make sure [Node.js](https://nodejs.org/) is installed, then run:

```bash
node --test tests/finance.test.mjs
```

## Project Structure

- `index.html` — Main entry point
- `src/styles.css` — Application styling
- `src/state.js` — State management and local storage
- `src/finance.js` — Financial calculations
- `src/chart.js` — Charts and visualizations
- `src/app.js` — Application logic and UI interactions
- `tests/finance.test.mjs` — Financial logic tests

## Data & Privacy

Forma stores your data locally in your browser using `localStorage`. It does not use a backend server or external database.

This project is for personal tracking and learning. It is not financial, tax, or investment advice.

## What I Did vs. Where AI Helped

I handled the product direction, budgeting rules, and decisions about how Forma should work. I also used AI to help implement and refine parts of the app.

- **Financial logic:** Designed the bucket system, 100% allocation rule, monthly rollovers, savings goals, and projections.
- **Data management:** Defined how data is stored, validated, migrated, and recovered, including undo/redo.
- **Interface:** Planned the dashboard, themes, keyboard shortcuts, and project structure. AI helped with parts of the initial UI, CSS, and interactions.
- **Testing:** Tested the app, checked edge cases, and reviewed AI-assisted code against my requirements.
