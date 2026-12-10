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
| **Transactions** | Every transaction in the month, printed as receipts: one per type (income, fixed, sinking funds, flexible, savings), each with its own paper colour. Filter by type and by one or more categories. Long receipts show the first lines with a "Show all" button. |
| **Calendar** | A month grid showing what was spent each day. Each day has squishy bubbles per category, scattered inside the day (bigger bubble = more spent; tap a day and they wobble), a colour-coded key underneath, and a "Biggest splurge" marker for the month. Select several days to add them up. |
| **Sinking funds** | Money set aside for future costs, shown as glass jars that fill up. A full jar gets the bow and a burst of confetti. Each jar has **Contribute** and **Edit** buttons. |
| **Goals** | Longer-term goals shown the same way, with target, saved amount, due date and status. |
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

## Jars, budget and income

- **Contribute** on a jar adds a real transaction to the month you pick, so the budget and the jar always agree. You can also take money out.
- Each jar **follows a budget category** (choose it in **Edit**). Money put into that category fills the jar.
- The amount to put in each week or month is **calculated** from the target, what is saved so far, the due date and how often you pay, so it changes when any of those do.
- **Jars as income:** when adding an **Income** transaction, "Comes out of a jar?" lets you pay out of a sinking fund or goal, for example money used on a trip. It lowers the jar and counts as income that month.
- A **PAID** stamp appears on fixed expenses and sinking funds once what you have spent reaches the planned amount.

## Saving

Changes are written straight into `data.js`.

1. Open the site in **Chrome or Edge**.
2. Click **Connect** in the sidebar (on a narrow window or phone it is the bar at the top of the page) and select `data.js` once. The browser may ask for permission again in a new session.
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
- Google Sheets sync
