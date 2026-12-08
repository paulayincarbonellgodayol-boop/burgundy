# Burgundy Ledger: demo

> **This is a demo copy.** All transactions, income, funds and goals are fictional, made up for a young professional living in a shared flat in Barcelona (October to early December 2026). When you click **Connect**, choose the `data.js` in *this* folder; anything you add or edit here is saved only to this demo.

*Money with intention.*

Burgundy Ledger is my personal budgeting app. It replaces the paid Financielle app with a private website that lives in this folder. Nothing is uploaded anywhere: all my data stays on my computer in a single file, `data.js`.

It keeps Financielle's monthly budget logic (income, fixed, sinking funds, flexible spending, and what is left over as "excess") in a burgundy and blush design.

## How to open it

Double-click `index.html`. There is nothing to install and no internet connection is needed. Fonts are bundled in `fonts/`.

## Pages

| Page | What it shows |
|---|---|
| **Overview** | Income, expenses, excess and excess rate for the month, a "Budget at a glance" summary, a spending donut chart, latest transactions and goals. |
| **Budget** | The full monthly plan: planned vs actual for every income line and category, grouped by Fixed, Sinking funds, Flexible and Excess. |
| **Transactions** | Every transaction in the month. Filter by type and by one or more categories at once. The total updates with the filter. |
| **Calendar** | A month grid showing what was spent each day. Each day has bubbles per category (bigger bubble = more spent), a colour-coded key underneath (tap a category to highlight it), and tapping a day lists its transactions. |
| **Sinking funds** | Money set aside for future costs (Christmas gifts, China trip, gifts), with progress bars, weekly or monthly contribution and due date. |
| **Goals** | Longer-term goals (Home Renovation, Emergency fund) with target, saved amount, monthly contribution and status. |
| **Insights** | Spending patterns and comparisons for the month. |

Use the arrows next to the month name to move between months. There is also a dark mode button in the sidebar.

## Adding and editing

- **+ Add transaction** opens a form where I pick the **type** (Flexible expense, Fixed expense, Sinking fund, Excess or Income), then the category, date, description and amount.
- Categories can be created on the spot.
- Every transaction and income line has a pencil (edit) and an × (delete) button.
- A new month copies the previous month's plan, and every category appears in every month.
- Income works like expenses: each income source (Salary, Parents, Tutoring…) can have many dated entries, for example several payments from the same person in one month. Pick **Income** as the type when adding a transaction.
- **Edit budget** (on the Budget page) opens the month's plan: set expected income and planned amounts, rename categories, add new ones, and remove unused ones. Changes apply to the month you are viewing.
- The **+** at the end of the month switcher creates the next month using the previous month's plan, then opens the budget editor.
- Excess entries are money set aside, so they are not counted as spending.

## Saving

Changes are written straight into `data.js`.

1. Open the site in **Chrome or Edge**.
2. Click **Connect** in the sidebar and select `data.js` once. The browser may ask for permission again in a new session.
3. After that, everything I add, edit or delete is saved to the file.

In other browsers, changes are kept as a draft in the browser, and the **Download data.js** button lets me save the file manually. If `data.js` was changed outside the site, the site refuses to overwrite it, which protects against losing data.

## Adding data through Claude

I can also send Claude a receipt photo or just tell it about a purchase, expense or income. Claude shows me the extracted details first and only saves them to `data.js` after I confirm.

## Folder contents

- `index.html`, `styles.css`, `app.js`: the website itself.
- `data.js`: all my data (months, transactions, sinking funds, goals). **Back this file up.**
- `assets/`: logo and favicon.
- `fonts/`: DM Serif Display (headings) and DM Sans (text).
- `font-preview.html`: the page used to choose fonts. It can be deleted.

## Brand

- Burgundy `#53001d` on blush `#f9efee`
- Crest logo with a ribbon bow and a B
- Headings in DM Serif Display, body text in DM Sans

## Not built yet

- Debts and Net worth
- Linking sinking fund contributions to the Sinking funds page balances
- Google Sheets sync
