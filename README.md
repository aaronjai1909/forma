# Forma

Forma is a personal finance tracker I built to help me organize my money, manage budgets, and track savings goals.

<!-- Add a screenshot of the Forma dashboard here. -->

## Features

- **Budgeting:** Organize money into Spending, Sinking Funds, and Long-Term Investments.
- **Transactions:** Track income, expenses, and transfers.
- **Savings goals:** Set targets and monitor progress.
- **Projections:** Explore possible future balances.
- **Customization:** Adjust themes, currency, income, and allocation rules.
- **Data persistence:** Automatically saves data using `localStorage`.

## Getting Started

1. Download or clone the repository.
2. Open `index.html` in your browser.
3. Set up your income and budget allocations.
4. Create buckets for different financial goals.
5. Start recording transactions.

## Using Forma

| **Feature** | **What it does** |
|---|---|
| **Home** | View your balances, income, spending, and financial summaries. |
| **Actual / Projected** | Switch between recorded finances and future projections. |
| **Month selector** | Navigate between monthly records. |
| **Add Entry** | Record income, expenses, or transfers. |
| **Buckets** | Create, edit, archive, and manage your budget categories. |
| **Edit Splits** | Adjust how your income is allocated across buckets. |
| **Your Goals** | Track progress toward your savings targets. |
| **Settings** | Change your theme, currency, profile, and income settings. |
| **Data Management** | Export, import, or reset your financial data. |

### A Few Things to Know

- Bucket allocations should add up to 100%.
- Sinking Fund buckets can be used to track savings goals.
- Transfers move money between buckets without counting as income or expenses.
- Projected balances are estimates, not guaranteed returns.
- Your data stays in your browser. Export backups regularly to avoid losing it.

## Running Tests

Make sure [Node.js](https://nodejs.org/) is installed, then run:

```bash
node --test tests/finance.test.mjs
```

## Project Structure

- `index.html` — Main entry point
- `src/styles.css` — Application styling
- `src/state.js` — State management
- `src/finance.js` — Financial calculations
- `src/chart.js` — Charts and visualizations
- `src/app.js` — Application logic and UI interactions
- `tests/finance.test.mjs` — Unit tests

## What I Did vs. Where AI Helped

Forma started as my own idea for a personal finance tracker. I wanted an application that could help me organize my money, manage financial goals, and understand where my income goes. I made the decisions about its features, budgeting system, design, and overall user experience.

I used AI as a development assistant to help turn those ideas into a working application. It helped write and refine code, troubleshoot bugs, and improve parts of the interface. I was responsible for defining requirements, reviewing suggestions, testing the results, and deciding what needed to change.

Some of the areas I worked on include:

- **Product direction:** Planned Forma's purpose, features, layout, and user experience.
- **Financial system:** Designed the bucket-based budgeting approach, allocation presets, rollover rules, and savings goals.
- **Financial calculations:** Defined how income, expenses, transfers, balances, and projections should work.
- **Data management:** Worked on local storage, backups, data validation, and recovery features.
- **Testing and refinement:** Tested the application, identified bugs and edge cases, and refined the implementation to match my requirements.

AI played an important role in the implementation, but the direction and decisions behind Forma came from me. I wanted to build something I would actually use while learning how its different parts work together.

## Disclaimer

Forma is a personal project for financial tracking and visualization, not professional financial, tax, or investment advice.
