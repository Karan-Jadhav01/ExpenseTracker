# Finora — Personal Expense Manager

A responsive, multi-user expense and income tracker built with **HTML5, CSS3, vanilla JavaScript (ES6+)** and **Supabase** for authentication, PostgreSQL data storage and avatar storage.

No framework, no build step and no custom backend.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)

---

## Live demo

**[Open Finora on GitHub Pages](https://karan-jadhav01.github.io/ExpenseTracker/)**

> Set the Supabase Auth **Site URL** to `https://karan-jadhav01.github.io/ExpenseTracker/` and add it to **Redirect URLs** (keep the localhost URLs for local development) when using the hosted version.

## Overview

Finora helps users understand where their money goes. Each account has its own private expenses, income records, categories and profile, protected by Supabase Row Level Security.

The app includes a dashboard, full expense/income management, category management, reports, profile editing with avatar upload, and a persistent light/dark theme.

The application lives in the [`expense-manager/`](expense-manager/) folder.

## Features

### Authentication
- Registration with email validation and password rules
- Login, logout and persistent sessions
- Forgot-password and password-reset flow
- Authentication guard on every private view
- User chip with name, avatar and profile shortcut

### Dashboard
- Current balance
- Total income and expenses
- Current-month spending
- Recent transactions
- Six-month expense chart
- Expense category donut chart

### Expenses and income
- Full create, edit and delete support
- Search by title or description
- Filters by category, payment method and date
- Sorting by date, amount and title
- Income-specific search, date filters and sorting

### Categories
- Nine default expense categories created per user
- Custom categories with type and colour
- Deleting a category safely reassigns its expenses to **Others**

### Profile
- View name, email, phone, date of birth, gender and account creation date
- Edit name, phone, date of birth and gender
- Read-only email field
- Validation for mandatory name, phone format, date of birth and gender
- Avatar upload and replacement in Supabase Storage
- File type and size validation
- Success/error notifications and toast messages

### Reports
- Preset and custom date ranges
- Income vs expense comparison
- Category breakdown
- Weekly and monthly trends
- Highest spending category
- Savings rate

### UX and themes
- Light and dark mode
- Follows the system theme until the user makes a choice
- Theme preference persists in `localStorage`
- Responsive sidebar navigation and mobile menu
- Loading states, confirmation dialogs, toasts, validation and empty states

### Security
- Supabase Row Level Security on all user tables
- Every row is restricted to `auth.uid() = user_id`
- Profile writes use the authenticated user ID only
- Avatar storage policies restrict files to the owner's folder
- Only the Supabase **anon/publishable** key is used in the browser
- The `service_role` key is never exposed

## Tech stack

| Layer | Technology |
| --- | --- |
| UI | HTML5, CSS3 |
| Logic | Vanilla JavaScript (ES6+) |
| Auth | Supabase Auth |
| Database | Supabase PostgreSQL |
| File storage | Supabase Storage |
| Charts | Dependency-free SVG charts |
| Hosting | Any static file server or static host |

## Project structure

```text
ExpenseTracker/
└── expense-manager/
    ├── index.html                 App shell, auth screen and views
    ├── README.md                  Detailed app documentation
    ├── SUPABASE_SETUP.md          Supabase project setup guide
    ├── supabase/
    │   ├── schema.sql             Tables, indexes, triggers, RLS policies, storage bucket
    │   └── profile_migration.sql  Upgrade for projects created with an older schema
    ├── css/
    │   └── style.css              Layout, components, themes and responsive styles
    └── js/
        ├── config.js              Public Supabase URL + anon key
        ├── supabase-client.js     Shared Supabase client
        ├── auth.js                Auth flows and session guard
        ├── database.js            Supabase table and storage operations
        ├── utils.js               Formatting, dates, validation and icons
        ├── charts.js              Dependency-free SVG charts
        ├── storage.js             Supabase-backed cache and async mutations
        ├── categories.js          Category management
        ├── expenses.js            Expense CRUD and filters
        ├── income.js              Income CRUD and filters
        ├── dashboard.js           Dashboard calculations and rendering
        ├── reports.js             Date-range analytics
        ├── profile.js             Profile view/edit and avatar upload
        ├── theme.js               Light/dark toggle and persistence
        └── app.js                 Navigation, modals, toasts and app boot
```

## Getting started

### Prerequisites

- A modern browser
- Python 3 (or VS Code Live Server) for the local development server
- A Supabase project

### 1. Set up Supabase

Follow the detailed guide in [`expense-manager/SUPABASE_SETUP.md`](expense-manager/SUPABASE_SETUP.md).

At a minimum:

1. Create a Supabase project.
2. Open the Supabase SQL editor and run [`expense-manager/supabase/schema.sql`](expense-manager/supabase/schema.sql).
3. If the project uses an older copy of the schema, run [`expense-manager/supabase/profile_migration.sql`](expense-manager/supabase/profile_migration.sql) once to add the profile fields and avatar storage.
4. Add your local URL to the Supabase Auth redirect URLs, for example:

   ```text
   http://localhost:8000
   ```

### 2. Configure the app

Open `expense-manager/js/config.js` and set your Supabase project values:

```js
window.FINORA_CONFIG = {
  supabaseUrl: "YOUR_SUPABASE_PROJECT_URL",
  supabaseAnonKey: "YOUR_SUPABASE_ANON_KEY",
  redirectTo: ""
};
```

Use only the **anon/publishable** key. Never put the `service_role` key in frontend code.

### 3. Run locally

From the repository root:

```bash
cd expense-manager
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

Use a local server rather than opening `index.html` directly so Supabase auth redirects work correctly.

## Database overview

The Supabase schema creates:

- `profiles` — user profile details and avatar URL
- `expenses` — expense records
- `incomes` — income records
- `categories` — per-user expense and income categories
- An `avatars` storage bucket with owner-only policies

Row Level Security is enabled on the application tables. A database trigger creates a profile and default categories for each new user.

## Architecture notes

- `js/database.js` is the only module that builds Supabase queries.
- `js/storage.js` keeps synchronous UI getters by caching the signed-in user's records in memory.
- Writes go to PostgreSQL first, then update the cache and re-render the views.
- `js/supabase-client.js` provides one shared Supabase client for the whole app.
- The frontend uses public credentials only; authorization is enforced by Supabase Auth and Row Level Security.

## Documentation

- [Application README](expense-manager/README.md)
- [Supabase setup guide](expense-manager/SUPABASE_SETUP.md)
- [Database schema](expense-manager/supabase/schema.sql)
- [Profile migration](expense-manager/supabase/profile_migration.sql)

## Notes

- Existing localStorage records from earlier versions are not migrated automatically.
- Each new account starts with nine default expense categories in Supabase.
- The project has no build step or npm dependencies.
- To deploy, upload the `expense-manager/` folder to any static host and add the deployed URL to the Supabase Auth redirect URLs.
