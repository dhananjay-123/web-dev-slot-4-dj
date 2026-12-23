# Set up accounts, rankings, events and push

The game works without any of this. For local work you don't need it either: `pnpm dev:full` starts a stand-in where you can sign in as anyone, and every name that starts with "admin" is an admin.

## 1. Database

1. Create a project on [Supabase](https://supabase.com).
2. Open **SQL Editor** and run each file in `supabase/migrations`, oldest first. Never run `supabase/local.sql` there.
3. In the project's API settings, copy the project URL, the publishable key and the secret key into `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`.

## 2. Sign-in with GitHub

1. On GitHub, open **Settings → Developer settings → OAuth Apps** and create an app. The callback URL is `https://<your-project>.supabase.co/auth/v1/callback`.
2. In Supabase, turn on the GitHub provider under Authentication, and paste the client ID and secret.
3. In the URL settings under Authentication, set the site URL and add `https://<your-site>/auth/callback` to the redirect URLs.

## 3. Push notifications

Run `pnpm push:keys` and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT` to `mailto:` and an address you read. Keep the pair: with new keys, everyone has to turn notifications on again.

## 4. Deploy

Add the variables in Vercel under **Settings → Environment Variables**, then deploy. They are read while building, so changes need a new deployment. The two secret ones are `SUPABASE_SECRET_KEY` and `VAPID_PRIVATE_KEY`.

## 5. First admin

Sign in once on the site, then run this in the SQL Editor:

```sql
insert into public.admins select id from public.profiles where username = 'your-name';
```

**Admin** now shows up in the menu.
