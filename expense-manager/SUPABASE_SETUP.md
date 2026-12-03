# Supabase setup for Finora

This document explains how to connect the existing Expense Manager to Supabase. No framework or backend code is required.

---

## 1. Create a Supabase project

1. Go to <https://supabase.com> and create a new project.
2. Wait until the database is ready.
3. Open **Project Settings → API**. You will need:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon / publishable key** (starts with `eyJ...`)

> **Never use the `service_role` / secret key in frontend code.** The anon key is safe only because Row Level Security is enabled in the SQL script below.

---

## 2. Run the database script

1. In Supabase, open **SQL Editor → New query**.
2. Paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql).
3. Click **Run**.

The script creates:

| Table | Purpose |
|---|---|
| `profiles` | One row per auth user (name, email, phone, DOB, gender, avatar URL, created/updated dates) |
| `expenses` | The signed-in user's expenses |
| `incomes` | The signed-in user's income records |
| `categories` | Per-user categories with `type` (`Expense` / `Income`) and `color` |

It also creates indexes, `updated_at` triggers, a trigger that creates a profile on sign-up, RLS policies that restrict every row to `auth.uid() = user_id`, and a public `avatars` Storage bucket with policies that only let a user write to their own folder.

If you created users *before* running the script, uncomment the backfill `INSERT` near the end of the SQL file so they get profiles too.

### Upgrading an existing project

If you already ran an older copy of `schema.sql`, either rerun the updated `schema.sql` (safe and idempotent) or run [`supabase/profile_migration.sql`](supabase/profile_migration.sql) once in the SQL Editor. Either option adds the missing profile columns, the `updated_at` trigger, and the `avatars` bucket/policies. Fresh installs only need `schema.sql`.

---

## 3. Add your keys to the frontend

Open [`js/config.js`](js/config.js) and replace the two placeholders:

```js
window.FINORA_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "eyJhbGciOi...your-anon-key...",
  redirectTo: "",
  productionRedirectTo: "https://karan-jadhav01.github.io/ExpenseTracker/"
};
```

`redirectTo` is optional. Leave it empty to use the current page address; `productionRedirectTo` is used automatically on GitHub Pages so auth emails point at the deployed app. Localhost keeps using its own address.

---

## 4. Configure authentication URLs

In Supabase: **Authentication → URL Configuration**.

- **Site URL**: the production address of the deployed app, e.g. `https://karan-jadhav01.github.io/ExpenseTracker/`
- **Redirect URLs**: add both the production app and your local development addresses:

```
https://karan-jadhav01.github.io/ExpenseTracker/
https://karan-jadhav01.github.io/ExpenseTracker/index.html
http://localhost:8000
http://localhost:8000/
http://localhost:8000/index.html
```

You can also add wildcard entries such as `https://karan-jadhav01.github.io/ExpenseTracker/**` and `http://localhost:8000/**`.

Email confirmation links use the `emailRedirectTo` value sent by the app. If that URL is not in **Redirect URLs**, Supabase falls back to **Site URL** — which is why an outdated localhost Site URL sends confirmation links to `http://localhost:8000`. Keep the default **Confirm signup** template using `{{ .ConfirmationURL }}` so the redirect is included.

If you test from `file://`, browsers and Supabase handle auth redirects inconsistently. **Use a local static server** for testing:

```bash
cd expense-manager
python -m http.server 8000
```

Then open <http://localhost:8000>. The app is still plain HTML/CSS/JS — the server only serves files.

### Email confirmation

- For a quick local test, go to **Authentication → Providers → Email** and turn **Confirm email** off.
- For production, leave it on. New users will be asked to confirm their email before signing in. Supabase sends the confirmation email automatically.

### Password reset flow

1. User clicks **Forgot password?** and enters their email.
2. Supabase emails a link that returns to your app with a recovery token in the URL.
3. The app detects Supabase's `PASSWORD_RECOVERY` event and shows the **Choose a new password** form.
4. After updating the password, the user is signed out and asked to sign in again.

The redirect URL must be listed in Supabase's Redirect URLs, or the link will be rejected.

---

## 5. Verify Row Level Security

In **Table Editor**, check that RLS is enabled on `profiles`, `expenses`, `incomes` and `categories`.

You can also test in the SQL editor while signed in as a user (RLS applies to the anon/authenticated roles, not the service role):

```sql
select count(*) from public.expenses; -- only your rows
```

Then sign in as a second user and confirm the counts are different. The frontend also filters by the signed-in user's ID, but RLS is the real security boundary.

---

## 6. What changed in the code

| File | Change |
|---|---|
| `js/config.js` | New — public Supabase URL and anon key |
| `js/supabase-client.js` | New — creates one shared client with persistent sessions |
| `js/database.js` | New — all Supabase table queries and row mapping |
| `js/auth.js` | Registration, login, logout, password reset, session guard, profile cache |
| `js/storage.js` | Supabase-backed cache; same synchronous getters, async writes |
| `js/database.js` | All Supabase table queries, profile update and Storage operations |
| `js/profile.js` | New — profile view/edit, validation, avatar upload |
| `js/app.js` | Async modal saving, loading overlay, user chip/profile shortcut, auth-aware navigation |
| `js/utils.js` | Email/phone/DOB validation, initials, extra icons |
| `index.html` | Auth screens, profile view/nav, loading overlay, user chip, script tags |
| `css/style.css` | Styles for auth, loading, user chip and responsive profile page |

The dashboard, reports, expense and income modules continue to read from `App.Storage` exactly as before. All calculations still come from actual stored records — now from PostgreSQL instead of localStorage.

---

## 7. Data migration note

The previous version stored records in `localStorage`. This version does **not** automatically import those records. Each user starts with the nine default expense categories in the database. If you need to migrate old local data, export it from your browser's `localStorage` keys (`finora.expenses.v1`, `finora.incomes.v1`) and insert it with the user's UUID after signing up. Ask if you'd like a migration script.

---

## 8. Test checklist

- [ ] Register a new user; profile row appears in `public.profiles`
- [ ] Confirm email (if enabled), then sign in
- [ ] Add, edit, delete an expense → rows change in `public.expenses`
- [ ] Add, edit, delete income → rows change in `public.incomes`
- [ ] Add a custom category → row appears in `public.categories`
- [ ] Refresh the page → session and data are still there
- [ ] Toggle light/dark mode → the theme changes immediately and survives a refresh
- [ ] Open **Profile** → name, email, phone, DOB, gender and created date are shown
- [ ] Edit Profile → save changes → values refresh and a success toast appears
- [ ] Try an invalid phone/DOB or unchanged save → it is rejected
- [ ] Upload, then replace an avatar → image appears in the page and user chip
- [ ] Sign out → app redirects to sign-in; back button cannot show private data
- [ ] Forgot password → reset email arrives and new password works
- [ ] Register a second user → they see none of the first user's records
