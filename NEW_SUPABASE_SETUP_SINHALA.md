# UDN ERP — NEW Supabase + GitHub + Vercel Setup

## 1. New Supabase project
1. Supabase Dashboard එකේ **New project** ඔබන්න.
2. Project name: `udn-graphic-printing-erp`
3. Strong database password එකක් දාලා safe තැනක save කරන්න.
4. Sri Lankaට ආසන්න region එක තෝරන්න.
5. Project ready වූ පසු **SQL Editor → New query** යන්න.
6. `supabase/migrations/0001_foundation.sql` file එකේ සම්පූර්ණ SQL copy කර **Run** කරන්න.

## 2. Admin login user
1. **Authentication → Users → Add user → Create new user** යන්න.
2. ඔබ භාවිතා කරන email එක සහ strong password එක දාන්න.
3. Auto confirm/Confirm email option එක enable කර user එක create කරන්න.
4. ERP login screen එකේ භාවිතා කරන්නේ මේ email + password එකයි.

## 3. Project URL සහ key
1. **Project Settings → API** (හෝ Connect/API Keys) යන්න.
2. Project URL copy කරන්න.
3. Publishable key හෝ legacy `anon public` key copy කරන්න.
4. Project folder එකේ `.env.local` file එකක් හදා මෙහෙම දාන්න:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

`service_role` secret key එක browser project එකට හෝ GitHub එකට කිසිවිටෙක දාන්න එපා.

## 4. Local test
```powershell
cd "D:\UDN SYSTEM"
npm install
npm run dev
```
Browser එකේ දෙන local URL එක open කර Supabase admin email/password එකෙන් login වෙන්න.

First login එකේ ZIP එකේ දැනට තිබෙන ERP data, settings, invoice design, customers, stock සහ history අලුත් Supabase snapshot එකට seed වෙනවා.

## 5. GitHub upload
GitHub එකේ private repository එකක් create කරන්න. ඉන්පසු project folder එකේ:

```powershell
git init
git add .
git commit -m "Prepare UDN ERP for Supabase cloud deployment"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

`.env.local`, `.env`, සහ `node_modules` GitHub එකට upload නොවේ.

## 6. Vercel deployment
1. Vercel Dashboard → **Add New → Project**.
2. GitHub repository එක import කරන්න.
3. Framework Preset: **Vite**.
4. Build Command: `npm run build`.
5. Output Directory: `dist`.
6. Environment Variables දෙක Production, Preview, Development සඳහා add කරන්න:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
7. **Deploy** කරන්න.

## 7. Final test
- Vercel live URL එක PC එකෙන් login කරන්න.
- Customer හෝ test job එකක් save කරන්න.
- Phone එකෙන් එම live URL එකට login කර saved data පේනවාද බලන්න.
- Phone/PC දෙකම open කරලා වෙනස realtime update වෙනවාද test කරන්න.

## Important
- පරණ Supabase project URL/key code එකෙන් ඉවත් කර ඇත.
- Vercel filesystem හෝ `data-store.json` API මත live data save නොවේ.
- Business data එක authenticated userගේ `erp_snapshots` row එකේ RLS protection සමඟ save වේ.
- Existing Invoice V6, Smart Stock, Finance, Customer, Job Entry සහ Settings design/logic වෙනස් කර නැත.
