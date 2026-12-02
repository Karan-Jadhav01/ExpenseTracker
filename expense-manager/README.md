# Finora — Personal Expense Manager

A responsive, multi-user expense and income tracker built with plain HTML5, CSS3 and vanilla JavaScript (ES6+), backed by **Supabase** (PostgreSQL + Auth). No framework and no custom backend required.

## Setup (required)

Follow **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)** to:

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql).
   - If you created the project with an older copy of the schema, rerun `schema.sql` or run [`supabase/profile_migration.sql`](supabase/profile_migration.sql) once to add profile fields and avatar storage.
2. Put your project URL and anon/publishable key in `js/config.js`.
3. Configure auth redirect URLs.

Then serve the folder and open it in a browser:

```bash
cd expense-manager
python -m http.server 8000
# visit http://localhost:8000
```

A local server is recommended for reliable Supabase auth redirects. Only the anon key is used in the browser; the service role key is never exposed.

## What's included

- **Authentication** — registration, email validation, password rules, login, logout, "remember session", forgot/reset password, and an auth guard on every view.
- **Dashboard** — balance, total income/expenses, current-month spending, recent transactions, six-month expense chart and a category donut chart — all from the signed-in user's database rows.
- **Expenses** — full CRUD with search by title/description, filters by category, payment method and date, plus date/amount/title sorting.
- **Income** — full CRUD with search, date filters and sorting.
- **Categories** — per-user defaults plus custom categories with type and colour; deleting a category reassigns its expenses to *Others*.
- **Profile** — view full name, read-only email, phone, date of birth, gender and account creation date; edit details, upload/replace an avatar in Supabase Storage, with validation and toasts.
- **Reports** — preset and custom date ranges, income vs expense comparison, category breakdown, weekly and monthly trends, highest spending category and savings rate.
- **Security** — Supabase Row Level Security restricts every row to `auth.uid() = user_id`.
- **Themes** — light and dark mode with a toggle on the sign-in screen and in the app header; follows your system preference until you choose a theme, then remembers it in `localStorage`.
- **UX** — sidebar navigation, mobile menu, loading states, confirmation dialogs, toasts, validation and empty states.

## File layout

```
expense-manager/
├── index.html
├── README.md
├── SUPABASE_SETUP.md
├── supabase/
│   ├── schema.sql         tables, indexes, triggers, RLS policies, avatars bucket
│   └── profile_migration.sql  upgrade for projects created with the older schema
├── css/
│   └── style.css
└── js/
    ├── config.js          public Supabase URL + anon key
    ├── supabase-client.js shared Supabase client
    ├── auth.js            auth flows and session guard
    ├── database.js        all Supabase table operations
    ├── utils.js           formatting, dates, validation, icons
    ├── charts.js          dependency-free SVG charts
    ├── storage.js         Supabase-backed cache + async mutations
    ├── categories.js      category management
    ├── expenses.js        expense CRUD + filters
    ├── income.js          income CRUD + filters
    ├── dashboard.js       dashboard calculations and rendering
    ├── reports.js         date-range analytics
    ├── profile.js         profile view/edit, validation, avatar upload
    ├── theme.js           light/dark toggle and persistence
    └── app.js             navigation, modals, toasts, app boot
```

`database.js` is the only module that builds Supabase queries. `storage.js` keeps the synchronous getters the UI already uses by caching the signed-in user's rows; every write goes to PostgreSQL first, then updates the cache and re-renders all views.

## Data migration note

Earlier localStorage records (`finora.expenses.v1`, `finora.incomes.v1`, `finora.categories.v1`) are not imported automatically. Each new account starts with nine default expense categories in the database.
