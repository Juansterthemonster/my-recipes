# Mi Sazón — Claude Context File

> Keep this file up to date after every session. It's what Claude reads first to get oriented.
>
> **Scope:** this file is about the app itself (product, code, design, releases). Marketing, positioning, store copy and growth plans live in `marketing.md` — read it for those, and don't duplicate its content here. Product work that marketing asks for gets logged here once built.

---

## What this app is

**Mi Sazón** — a personal digital recipe book with social sharing. Mobile-first React app with a warm, editorial design system. Built as a personal project; live on Vercel and connected to Supabase.

- **Live URL:** https://my-recipes-juansterthemonsters-projects.vercel.app (check Vercel dashboard for exact URL)
- **GitHub:** https://github.com/Juansterthemonster/my-recipes
- **Local dev:** `cd ~/Developer/misazon/my-recipes && npm run dev` → http://localhost:5173

---

## Tech stack

| Layer       | Choice                                          |
|-------------|-------------------------------------------------|
| Frontend    | React 19 + Vite 8                               |
| Styling     | Tailwind CSS 3 + CSS custom properties (tokens) |
| Database    | Supabase (Postgres, free tier)                  |
| Storage     | Cloudflare R2 (free tier, `mi-sazon-photos` bucket) |
| Auth        | Supabase Auth (email/password)                  |
| Fonts       | Fraunces (display) + Plus Jakarta Sans (body/UI)|
| Hosting     | Vercel                                          |

---

## Project structure

```
my-recipes/
  src/
    index.css              CSS tokens (:root), Tailwind imports, number input resets
    App.jsx                View router (browse / detail / add / edit / reset), session handling, toast state
    supabase.js            Supabase client init
    components/
      AuthScreen.jsx       Sign in, sign up, forgot password, email verification — all auth modes
      ResetPassword.jsx    Password reset form (shown after clicking email reset link)
      Browse.jsx           Nav, tabs (My recipes / Liked / Explore), masonry grid, empty states
      Detail.jsx           Recipe detail view, photo upload, like/bookmark actions, kebab menu, scaling
      RecipeForm.jsx       Add/edit form with photo upload, ingredients, steps, time/serves
      TimePicker.jsx       toMins(), fromMins(), formatTime() helpers
      Toast.jsx            Animated bottom-left success toast
      Profile.jsx          Account settings: stats, change username, change password, sign out
    utils/
      scaleIngredient.js   Pure scaling utility — parses cooking amounts, returns scaled string
      uploadToCloudinary.js  Uploads compressed blob to Cloudinary via unsigned preset; appends timestamp to public_id for replacement support
  supabase_migration_username.sql          SQL to create profiles + likes tables (run once in Supabase SQL editor)
  supabase_migration_activity_counts.sql   SQL for get_recipe_activity_counts RPC — needed for "Others' activity" stats (run once)
  supabase_migration_collection_details.sql SQL adding collections.description + cover_photo_url (run once, v4.5)
  supabase_migration_language.sql          profiles.language (v4.8)
  supabase_migration_admin_dashboard.sql   admins table + is_admin() + admin_user_stats() (v4.10)
  supabase_migration_admin_recent_recipes.sql admin_recent_recipes() (v4.11)
  supabase_migration_explore.sql           recipes.made_public_at + trigger, profiles.explore_seen_at (v4.12)
  supabase_migration_delete_account.sql    delete_my_account() (v4.15)
  supabase_migration_user_pages.sql        user_pages + get_user_page() + admin_hide_user_page() + reports.target_type (v4.45)
  src/i18n/                index.jsx (provider, t, tagLabel, translate) + locales/*.js (en/fr/es, auto-merged)
  src/components/AdminDashboard.jsx, PasteIngredientsModal.jsx, LegalPage.jsx, ChooseUsername.jsx   (v4.10 / v4.9 / v4.14 / v4.16)
  src/utils/parseIngredients.js, adminSeen.js                    (v4.9 / v4.11)
  vercel.json             SPA rewrite rule for /recipe/:id deep links
  vite.config.js          Vite config — server.host:true for WiFi local dev
  CLAUDE.md               ← this file
  marketing.md            Marketing plan, voice, channels (separate from this file)
  docs/README.md          Index of all docs (start here to find anything)
  docs/design/STYLEGUIDE_v2.md   Full design system reference (colours, type, icons, components)
  docs/handoffs/          Old repo-era handoffs (newer cross-platform handoffs live in the Claude Project)
  docs/archive/           Superseded files
  README.md               Public-facing setup docs
```

---

## Design system (source of truth: index.css)

See `docs/design/STYLEGUIDE_v2.md` for the complete visual reference, and **`docs/design/DESIGN.md` for standing design rules — read it before building any UI. In particular: every CTA on top of a photo uses the frosted-glass style (`ON_IMAGE_PILL` / `ON_IMAGE_ROUND` in `src/utils/glass.js`), never stars or solid fills.** Quick token lookup:

### Colours
| Token | Hex | Role |
|---|---|---|
| `--green-primary` | `#5E7C3F` | Primary CTA, brand green |
| `--green-dark` | `#2C3D1C` | Headings, primary text |
| `--green-mid` | `#4A6230` | Button hover |
| `--green-light` | `#EBF0E4` | Hover states, chips, pill bg |
| `--green-tint` | `#F4F7F0` | Vegetarian tag bg |
| `--violet-accent` | `#8661C1` | Filter pills selected, pescatarian text |
| `--violet-light` | `#EDE8F7` | Filter pills unselected, pescatarian bg |
| `--amber-accent` | `#FCBA04` | Dietary selector active state (form) |
| `--amber-light` | `#FFFBEB` | Dietary active bg |
| `--ruby-red` | `#A31621` | Error messages, form validation only |
| `--ruby-light` | `#FDF2F3` | Error block bg |
| `--graphite` | `#2C302E` | Meal type selector active state (form) |
| `--graphite-light` | `#F2F3F2` | Meal type active bg |
| `--cream` | `#F9F6F0` | Page background |
| `--cream-mid` | `#F2EDE4` | Gluten free tag bg, ghost btn bg |
| `--white` | `#FFFFFF` | Card surfaces |
| `--text-primary` | `#2C3D1C` | Main text |
| `--text-secondary` | `#6B7A5A` | Body text, secondary labels |
| `--text-tertiary` | `#9EAB8C` | Decorative only |
| `--border` | `#C8C8C8` | Input borders |
| `--border-soft` | `#E3E3E3` | Card borders, dividers |

**v2 additions (not yet in tokens — used as inline hex):**
- Heart fill: `#D7191D` — liked/favourited state on cards and Detail
- Frosted overlay buttons: `background: rgba(0,0,0,0.24), backdropFilter: blur(12px), borderRadius: 8` (called `blurBtn` in Detail.jsx)

### Typography
- **Display/headings:** Fraunces, weight 400 (regular + italic)
- **Body/UI/labels:** Plus Jakarta Sans, weights 300/400/500/600
- **Wordmark "MI SAZÓN":** Plus Jakarta Sans, weight 800, `0C3D4E`, letterSpacing 0.06em, uppercase
  - Post-login nav: `1.45rem`
  - Auth screens: `1.15rem`

### Radius
| Token | Value | Used for |
|---|---|---|
| `--r-sm` | `8px` | Inputs, small cards |
| `--r-md` | `14px` | Medium cards |
| `--r-lg` | `22px` | Large cards, ingredient/method blocks |
| `--r-full` | `999px` | Buttons, pills, tags |

---

## Supabase schema

### recipes table
```sql
create table recipes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references auth.users(id) on delete cascade,
  name             text not null,
  description      text,
  ingredients      jsonb default '[]',   -- [{ name, amount, optional }]
  steps            text[] default '{}',
  active_time_mins integer,              -- prep time in minutes
  total_time_min   integer,              -- total time lower bound
  total_time_max   integer,              -- total time upper bound (optional)
  serves           integer,
  cost_usd         numeric(6,2),
  cuisine          text,
  dietary          text[],               -- ['Vegetarian', 'Gluten free', ...]
  meal_type        text[],               -- ['Breakfast', 'Dinner', ...]
  photo_url        text,                 -- public URL from Cloudflare R2
  photos           jsonb default '[]',   -- v4: ordered photo gallery; photo_url always mirrors photos[0]
  is_public        boolean default false,
  copied_from      uuid references recipes(id) on delete set null, -- v2: set when "Add to my recipes" copies a public recipe
  created_at       timestamptz default now()
);
```

### likes table (added v2)
```sql
create table public.likes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  recipe_id  uuid references recipes(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, recipe_id)
);
-- RLS: authenticated users can INSERT/DELETE their own rows; SELECT own rows
```

### profiles table (added v2 — run `supabase_migration_username.sql`)
```sql
create table public.profiles (
  id         uuid references auth.users(id) on delete cascade primary key,
  username   text unique not null
               check (char_length(username) between 3 and 20)
               check (username ~ '^[a-zA-Z0-9_-]+$'),
  created_at timestamp with time zone default now()
);
-- RLS: public SELECT (anon reads for uniqueness checks), authenticated INSERT/UPDATE own row
```

### Cloudflare R2 (photo storage — migrated from Cloudinary in v4.3)
- **Bucket:** `mi-sazon-photos` (Account API token, scoped to Object Read & Write on this bucket only)
- **Key pattern:** `mi-sazon/{recipeId}_{timestamp}_{random6}.{ext}` — random suffix guards against collisions when several photos for the same recipe upload in quick succession
- **Public access:** via the bucket's R2.dev public development URL (`VITE_R2_PUBLIC_URL`) — not a custom domain yet; fine for current traffic, revisit if `r2.dev`'s rate limit ever becomes a problem
- Upload is a two-step presigned-URL flow, not a direct unsigned POST like Cloudinary was:
  1. Browser calls `POST /api/presign-upload` (Vercel serverless function, `api/presign-upload.js`) with `{ publicId, contentType }`
  2. That function (holds the only copy of the R2 secret keys, server-side only) returns a short-lived (60s) presigned PUT URL + the final public URL
  3. Browser PUTs the already-compressed blob straight to R2 — `src/utils/uploadToR2.js` does both steps, same `uploadToR2(blob, publicId) -> Promise<string>` signature the old `uploadToCloudinary.js` had
- Objects are uploaded with `Cache-Control: public, max-age=31536000, immutable` — safe because every key is unique per upload, never overwritten
- `photo_url` in DB stores the R2 public URL (`https://pub-<id>.r2.dev/mi-sazon/...`)
- Env vars required (in both `.env` and Vercel): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `VITE_R2_PUBLIC_URL`
- `src/utils/uploadToCloudinary.js` and `VITE_CLOUDINARY_*` env vars are left in place, unused, for rollback reference — nothing imports them anymore

---

## Key architecture decisions

### Auth flow (v2)
- Auth state managed entirely in `App.jsx` via `supabase.auth.onAuthStateChange`
- `session` state: `undefined` = loading, `null` = signed out, object = signed in
- `view === 'reset'` branch rendered **before** `!session` guard — because Supabase issues a temporary session with the recovery token
- `PASSWORD_RECOVERY` event: `onAuthStateChange` catches it, sets `view='reset'`, renders `<ResetPassword>`
- `ensureProfile()` runs on every sign-in — idempotent, checks for existing row before inserting

### Username
- Collected at signup, stored in `user_metadata.username`
- Profiles row created on first sign-in via `ensureProfile()` in App.jsx
- Displayed as `@username` in nav dropdown and on public recipe cards
- Public SELECT on profiles table enables uniqueness check before the user has a session

### Photo uploads
- Detail page: hidden `<input type="file">` + `useRef`. Clicking the "Add photo" placeholder triggers it
- RecipeForm: same pattern for add/edit flow
- **v4.3:** upload now goes through a presigned-URL round trip (see Cloudflare R2 section above) instead of a direct unsigned POST — the only server-side involvement is generating the 60-second presigned URL, the actual file bytes still go straight from browser to storage
- **v4:** both spots now accept multiple files (`multiple` attribute) and manage an ordered `photos` array; `photo_url` always mirrors `photos[0]` as the cover so every card/collage view is unaffected

### Tabs & public recipes
- Three tabs in Browse: **My recipes** (mine), **Liked** (favourites + liked public), **Explore** (all public)
- Public recipe cards show `by @username` — fetched in a single `IN` query on `profiles` after loading public recipes, then merged into a profileMap

### Likes system (v2 — Option A: separate `likes` table)
- `fetchAll` in Browse runs three parallel queries: myRecipes, pubRecipes, `likes` (for current user)
- Builds a `likedIds` Set from the likes query; stamps `is_liked` onto each public recipe object
- `toggleLike` does optimistic UI update then insert/delete on `likes` table
- **Liked tab** shows `myFavs` (my recipes with `is_favourite: true`) + `likedPublicFiltered` (public recipes I've liked)
- Mixed card rendering in Liked tab: `recipe.user_id === session.user.id ? <MyRecipeCard> : <PublicRecipeCard>`
- Chose separate table over reusing `is_favourite` so liked-but-not-owned recipes stay out of My recipes and to enable future like counts

### "Add to my recipes" (v2)
- Non-owner viewing a public recipe sees "Add to my recipes" button in the nav header (styled identical to Edit button)
- `handleAddToMyRecipes` strips client-side fields (`author_username`, `is_liked`), inserts a copy with `copied_from: recipe.id`, `is_public: false`, `user_id: session.user.id`
- Button transitions to "Added ✓" (muted, disabled) after first click — checked on mount via `.maybeSingle()` query for existing `copied_from` row

### Styling approach
- Tailwind for layout/responsive breakpoints
- All design tokens in CSS custom properties on `:root`
- Inline styles reference tokens (e.g. `color: 'var(--green-primary)'`)
- `blurBtn` constant in Detail.jsx for frosted-glass overlay buttons on photo backgrounds

### Desktop layout
- Full-width nav/filterbar breakout: `lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]`
- Content capped at `max-w-[1400px]`
- Recipe grid: masonry via CSS `columns` (2 col → 3 col → 4 col)

### Error styling
- Ruby Red exclusively — `background: #fdf2f3`, `border: 1px solid #f5baba`, `color: #a31621`

---

## Component notes

### AuthScreen.jsx
Handles 5 modes via `mode` state: `'signin' | 'signup' | 'verify' | 'forgot' | 'forgot-sent'`

- `AuthShell` component: shared nav + centred container used across all modes
- `PasswordField` component: input with right-side eye toggle (show/hide password)
- `EyeIcon` component: two-state SVG (open eye / struck-through eye)
- Username field validates: 3–20 chars, `/^[a-zA-Z0-9_-]+$/`, real-time uniqueness check against profiles table
- "Forgot your password?" link: right-aligned below password field in sign-in mode only
- `handleForgot` always redirects to `forgot-sent` — never reveals whether email exists
- `redirectTo` for password reset: `window.location.origin + '/'`

### ResetPassword.jsx
- Standalone component with same `AuthShell` nav as AuthScreen
- Two `PasswordField`s (new + confirm), validation, calls `supabase.auth.updateUser({ password })`
- On success: calls `onDone()` — user already has active session
- On error: message about expired link

### Browse.jsx
- Nav: wordmark at `1.45rem`, dropdown shows `@username` (falls back to email)
- TABS: `[{key:'mine'}, {key:'favourites', label:'Liked'}, {key:'public', label:'Explore'}]`
- First tab is flush-left (paddingLeft: 0), others `paddingLeft: 16`
- `EmptyMyRecipes`: plus-circle SVG, clickable card that triggers onAdd
- `EmptyLiked`: heart SVG (`#D7191D`), static message
- `EmptyExplore`: compass SVG, static message
- **Card top-row alignment:** All four card variants (MyRecipeCard image/no-image, PublicRecipeCard image/no-image) use `alignItems: 'center'` on their top-row flex container so the prep-time tag and heart icon stay vertically centred
- **PublicRecipeCard:** Has its own heart icon (red fill when liked) wired to `onToggleLike`. No bookmark/add-to-recipes action on the card — that lives in Detail nav
- **Attribution colour:** on-photo cards use `rgba(255,255,255,0.55)` (semi-opaque white); no-photo cards use `var(--text-tertiary)`

### Detail.jsx
- `photoInputRef` + `uploading` state for photo upload without navigating to edit
- No-photo state (owner): `#EFEFED` button, `height: 100px`, camera icon, "Add photo" — with blurBtn heart overlaid
- Heart fill colour: `#D7191D`
- **Owner vs non-owner heart:** Owner sees their bookmark heart; non-owner sees a like heart (`isLiked` / `handleToggleLike`) — both use `blurBtn` style on photo, positioned identically
- **Non-owner nav:** "Add to my recipes" button sits next to the back arrow in the header nav, styled identically to the Edit button (same font, padding, border, radius, colour `#0C3D4E`). Shows "Saved to my recipes" in muted italic after clicking
- **`by @username` byline:** Renders below `<h1>` at `0.82rem`, `var(--text-tertiary)` — replaces the old "🌍 Public recipe" violet pill badge
- **On-mount fetch for non-owners:** Parallel `.maybeSingle()` queries for `likes` and `recipes(copied_from)` to seed `isLiked` and `isAdded` state
- **Read-only mode** (`readOnly` prop): nav shows wordmark + "Sign in to save"; heart, photo upload, add-to-recipes all hidden; used for share-link visitors
- **Recipe scaling:** `scaledServings` state + `scaleFactor = scaledServings / recipe.serves`; `+`/`−` stepper (square, SVG icons, dark teal active); "Reset" dotted link when active; `WarnIcon` (amber ⚠) on unscalable amounts
- **Share icon (`ShareBtn`):** 44×44, Android share icon, `#0C3D4E`; lives in the **eyebrow row** alongside the meal-type label (`marginRight: -12` keeps right edge 12px from card edge); toggles to checkmark for 2 s after copy; `handleCopyLink` uses 3-tier fallback: native share sheet → Clipboard API → `execCommand`
- **Eyebrow row:** Flex row (`justifyContent: space-between`) containing meal-type label (left) and share icon (right); rendered whenever either element is needed; omitted entirely if neither applies
- **Photo carousel (v4):** header image becomes a swipeable horizontal-scroll carousel with dot indicators when `recipe.photos.length > 1`; single photo renders unchanged. Owner's "Add photo" control now multi-selects and appends rather than replaces

### RecipeForm.jsx
- Photo remove button: trash SVG icon (not ×)
- **Multi-photo picker (v4):** `PhotoGridUpload` replaces the single-photo `PhotoUpload` — thumbnail strip + "+" add tile, `multiple` file input, first photo = cover (auto, no manual override in v1)
- **Ingredient focus-scroll fix:** Uses `pendingFocusRef = useRef(null)` + a dependency-free `useEffect` that runs after every render. `addIng` sets `pendingFocusRef.current = ingredients.length` before calling `setIngredients`; the effect fires post-DOM-commit, calls `el.focus({ preventScroll: true })` then `el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })`. Replaced the old `setTimeout(..., 30)` hack which was firing before the DOM updated.

### Favicon
- `public/favicon.svg`: dark teal `#0C3D4E` circle, white bold "MS" centered (`dominant-baseline="central"`, `text-anchor="middle"`, `font-size="17"`, `letter-spacing="1"`)
- `public/favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`: generated with Python Pillow (RGBA, anti-aliased DejaVuSans-Bold)
- `public/favicon.ico`: multi-size ICO bundle
- `index.html`: full link tag stack for all sizes + `<title>Mi Sazón</title>`

### Profile.jsx (v3 — new)
- Props: `session`, `username`, `onBack`, `onSignOut`, `onUsernameChange`
- Stats: Fraunces `2rem` numerals for public recipe count + times-copied count; fetched via `count: 'exact', head: true` + `IN` aggregate on `copied_from`
- Change username: 400 ms debounced uniqueness check; `usernameStatus: null | 'checking' | 'available' | 'taken' | 'invalid'`; updates both `profiles` table and `auth.user_metadata`; calls `onUsernameChange` to update nav immediately
- Change password: two `PasswordField` components (eye toggle); `supabase.auth.updateUser({ password })`; green success banner
- Sign out: outline button, hover border lifts to `#0C3D4E`
- Reuses `EyeIcon` + `PasswordField` patterns from AuthScreen

### scaleIngredient.js (v3 — new)
- Pure utility, no React dependencies
- `parseLeading(str)`: handles mixed+vulgar (`1½`), lone vulgar (`½`), ranges (`2–3`), mixed slash (`1 1/2`), slash fraction (`1/2`), plain number
- `toDisplayString(n)`: rounds to nearest cooking fraction via `FRAC_DISPLAY` lookup; falls back to 1 decimal if >0.08 off
- `scaleIngredient(amount, factor)` → `{ result: string, unscalable: boolean }`

---

## Known issues / things to watch

- `mi-sazon/` folder in the projects directory is an empty scaffold — the real code is in `my-recipes/`
- Vite/Rolldown build (`npx vite build`) fails in the Cowork Linux VM — Rolldown's native binary is incompatible with the VM architecture. The real build runs fine on the user's Mac and on Vercel. Use a Node.js syntax check as a proxy
- **Password reset on localhost:** Supabase blocks the redirect unless `http://localhost:5173` and `http://localhost:5173/` are added in Supabase Dashboard → Authentication → URL Configuration → Redirect URLs
- `cost_usd` column exists in DB but is not exposed in the UI
- **Share link read-only view** has no loading skeleton — brief blank while recipe fetches on first visit
- **`scaleIngredient`** returns `unscalable: true` for purely descriptive amounts ("a pinch", "to taste") — this is correct; ⚠ icon is shown next to those ingredients when scaling is active
- **"Others' activity" stats require the RPC migration** — `theirCopiedCount` and `theirLikedCount` in Profile.jsx use `supabase.rpc('get_recipe_activity_counts')`. If the function hasn't been created yet (run `supabase_migration_activity_counts.sql` in the Supabase SQL editor), both counters will show 0. The "Your stats" block is unaffected.

---

## Architecture note: RLS and cross-user counts

Direct Supabase client queries cannot count other users' private rows — RLS blocks them by design:
- `recipes` copied by others are `is_public: false` and invisible to the original author
- `likes` SELECT policy is scoped to `user_id = auth.uid()` (own rows only)

Any counter that needs to aggregate data across users must use a `SECURITY DEFINER` Postgres function (RPC). These functions run with database-owner privileges server-side and return only the aggregate — no raw rows are exposed. See `get_recipe_activity_counts` as the pattern to follow.

---

## Version history

### v1.0 — MVP (shipped)
- Browse, Detail, Add/Edit screens
- Supabase persistence
- Dietary tags, time filters, search
- Toast notifications
- Deployed to Vercel

### v1.1 — Polish (shipped ✓)
- CSS Grid layout: 1 col → 2 col → 3 col
- Emoji tile replaced with solid `--green-light` block
- meal_type as muted uppercase eyebrow label
- FilterBar → SearchBar (time pills removed)
- Ingredient rows: stacked name/amount layout
- Form: two-col desktop layout, dietary single-select (Amber Gold), meal type multi-select (Graphite), Ruby Red errors
- Design tokens: Amber Gold, Ruby Red, Graphite added

### v2.0 — Social + Auth (shipped ✓, commit `6a0a7eb`)

**Auth system**
- Email/password sign-in and sign-up
- Username collection at signup with real-time uniqueness validation
- Email confirmation flow with clean verify screen
- Forgot password flow → reset email → password reset form
- Session management in App.jsx with `supabase.auth.onAuthStateChange`
- `PASSWORD_RECOVERY` event handling for reset link flow
- Profiles table in Supabase (`supabase_migration_username.sql`)

**Browse**
- Three tabs: My recipes / Liked / Explore
- Masonry grid (CSS columns)
- Public recipe cards with `by @username` attribution and like heart
- Profile enrichment via batch `IN` query
- Empty states for all three tabs with on-brand SVG icons
- Heart fill colour changed to `#D7191D`
- Wordmark size increased to `1.45rem`
- Card top-row flex changed to `alignItems: 'center'` (all 4 variants) — prep-time tag and heart vertically centred
- Liked tab renders both own favourites and liked public recipes (mixed card types)

**Likes (new `likes` table — Option A)**
- Separate `likes` table (user_id, recipe_id, unique constraint)
- Three parallel queries in `fetchAll`: myRecipes, pubRecipes, likes → builds `likedIds` Set
- Optimistic toggle on heart icon in Explore + Detail
- Liked tab shows union of `myFavs` and `likedPublicFiltered`

**Detail**
- Direct photo upload from detail view (no edit navigation required)
- "Add photo" placeholder for recipes without a photo (owner only)
- Like/bookmark with frosted-glass overlay buttons on photos; non-owner heart wired to `likes` table
- `by @username` byline (quiet, `var(--text-tertiary)`) replaces "🌍 Public recipe" pill badge
- "Add to my recipes" button in nav header (styled like Edit); copies recipe with `copied_from` field; shows "Added ✓" after use
- Removed extra like/add CTA from the info card section

**RecipeForm**
- Trash icon replaces × on photo remove button
- Ingredient focus-after-add scroll fix: `pendingFocusRef` + `useEffect` replaces `setTimeout` hack

**Favicon**
- New `public/favicon.svg`: dark teal `#0C3D4E` circle with centered white "MS"
- PNG exports: 16×16, 32×32, 48×48 (Python Pillow); `.ico` bundle
- `index.html` title set to "Mi Sazón"; full favicon link tag stack added

**Auth screens**
- Consistent header style matching post-login nav (same bg, wordmark colour)
- Password visibility toggles on all password fields
- Clean email confirmation screen (no emoji)
- Forgot password and forgot-sent states

**New files**
- `AuthScreen.jsx` — complete rewrite (was not present in v1)
- `ResetPassword.jsx` — new
- `supabase_migration_username.sql` — new (profiles table + likes table)
- `STYLEGUIDE_v2.md` — new
- `CLAUDE.md` — new (this file)

### v3.0 — Scaling, sharing, and profiles (shipped ✓, commit `855b944`, 2026-03-26)

**Recipe scaling**
- `src/utils/scaleIngredient.js` — pure utility handles mixed numbers, vulgar fractions, slash fractions, ranges
- Serves stepper (`+`/`−`) in Detail header card; `scaleFactor` applied to all ingredients live
- Stepper buttons: square (`borderRadius: 6`), SVG stroke icons, dark teal active state
- Amber ⚠ icon on ingredients whose amounts couldn't be parsed/scaled
- "Reset" dotted link appears only when scaling is active

**Share public links**
- `vercel.json` rewrite rule: all paths → `/index.html` (required for SPA deep links on Vercel)
- `/recipe/:id` route parsed on mount in `App.jsx` via pathname regex
- Read-only `Detail` view for logged-out visitors ("Sign in to save" nav)
- Logged-in users auto-redirected from share URL to normal Detail view
- `handleCopyLink`: 3-tier fallback (native share sheet → Clipboard API → execCommand)
- "Recipe link copied" toast on clipboard success; share icon toggles to checkmark for 2 s
- Share icon (`ShareBtn`): 44×44, Android style, `#0C3D4E`; lives in eyebrow row with meal-type label

**User profiles**
- New `Profile.jsx` view: stats (public recipes, times copied), change username, change password, sign out
- Debounced username uniqueness check (400 ms); updates both `profiles` table and `user_metadata`
- Browse nav dropdown: "Profile & settings" option added above "Sign out"

**Other**
- `vite.config.js`: `server.host: true` for WiFi local network dev

### v3.1 — Public badge, ingredient search, stats overhaul (shipped ✓, 2026-03-27)

**Public badge on My Recipe cards (Browse.jsx)**
- `MyRecipeCard` (both photo and no-photo variants) now shows a "Public" pill when `recipe.is_public === true`; nothing shown for private recipes
- Pill renders first in the label row, before the dietary tag, in a `display: flex` row with `gap: 6`
- Photo card style: `rgba(255,255,255,0.18)` bg + `backdropFilter: blur(4px)` — matches frosted-glass pattern
- No-photo card style: `var(--green-light)` bg / `var(--green-primary)` text — consistent with teal palette
- Same `0.72rem` / weight 600 / `border-radius: 999px` as dietary label

**Ingredient search (Browse.jsx)**
- Added `matchesSearch(recipe, q)` helper alongside `matchesFilters`
- Logic: returns `true` immediately when query is empty; checks `recipe.name` first (fast-path short-circuit); if name misses, scans `ingredients[].name` via `.some()`
- OR logic, equal weight — a recipe surfaces if name **or** any ingredient name contains the query
- Applied to all three filtered lists: `myFiltered`, `pubFiltered`, `likedPublicFiltered`
- Purely client-side on already-fetched data; no added network requests

**Profile stats overhaul (Profile.jsx)**
- Added `StatGrid` reusable component: 2-col CSS grid, `var(--green-tint)` tiles, label above number, `minHeight: 88` for tap targets
- State expanded from 2 to 6 counters — all null until resolved (renders `—` while loading):
  - `totalCount` — all my recipes
  - `publicCount` — my recipes marked `is_public`
  - `myCopiedCount` — recipes where `user_id = me AND copied_from IS NOT NULL` (public recipes I added)
  - `myLikedCount` — rows in `likes` where `user_id = me` (recipes I've liked)
  - `theirCopiedCount` — recipes where `copied_from IN myIds` (others who copied mine)
  - `theirLikedCount` — rows in `likes` where `recipe_id IN myIds` (others who liked mine)
- First `Promise.all` fetches the four "my activity" queries in parallel; second `Promise.all` (gated on `myIds.length > 0`) fetches others' activity
- Two stat blocks in the profile card:
  - **"Your stats"** — Total recipes / Public recipes / Recipes I've copied / Recipes I've liked
  - **"Others' activity on your recipes"** — Times copied / Times liked (separated by `var(--border-soft)` divider + `sectionLabel`)

### v3.3 — Migrate photo storage from Supabase to Cloudinary (shipped ✓, 2026-04-05)

**Motivation:** Supabase free tier egress quota exceeded (Cached Egress Exceeded warning). Photos were the dominant source of egress.

**Changes**
- `src/utils/uploadToCloudinary.js` — new upload utility; POSTs compressed blob to Cloudinary unsigned upload API; appends `_${Date.now()}` to public_id to support photo replacement (unsigned presets do not allow overwrite)
- `Detail.jsx` + `RecipeForm.jsx` — swapped Supabase Storage upload calls for `uploadToCloudinary()`; Supabase Storage no longer used anywhere in the frontend
- `scripts/migrateToCloudinary.mjs` — one-time migration script; downloads all existing photos from Supabase Storage, uploads to Cloudinary, updates `photo_url` in DB; safe to re-run (skips already-migrated rows)
- All 62 existing recipe photos migrated successfully; `photo_url` values now point to `res.cloudinary.com`
- Supabase Storage bucket `recipe-photos` can be emptied to reclaim egress headroom

**Env vars added**
- `VITE_CLOUDINARY_CLOUD_NAME=dkv15gp0t`
- `VITE_CLOUDINARY_UPLOAD_PRESET=mi-sazon`
- Added to both `.env` (local) and Vercel environment variables

---

### v3.2 — Photo compression, WebP conversion, and recipe-anchored storage (shipped ✓, 2026-03-28)

**Photo compression pipeline (`src/utils/compressImage.js` — new)**
- Pure browser utility using Canvas API — no npm dependency
- Resizes to max 1800px on the longest edge (`withoutEnlargement`), converts to WebP at quality 0.82
- EXIF orientation handled correctly: modern browsers apply EXIF when rendering `<img>` to canvas, so the drawn pixels are already correctly oriented before `toBlob()`
- Used by both Detail.jsx (direct upload) and RecipeForm.jsx (add/edit form)

**Recipe-anchored storage paths**
- Storage path changed from `{user_id}/{Date.now()}.webp` to `{user_id}/{recipe_id}.webp`
- Photo filename IS the recipe ID — impossible to assign a photo to the wrong recipe
- Replacing a photo overwrites the same path (`upsert: true`) — no orphaned files accumulate
- New recipes call `crypto.randomUUID()` client-side before the DB insert so the storage path and DB row share the same ID from the first write

**Migration scripts (`scripts/` — new, run from local Mac, not bundled)**
- `migratePhotos.mjs` — one-time script to compress all existing Storage photos and update `photo_url` in the DB; uses `sharp` + `.rotate()` for EXIF-correct orientation
- `fixPhotoOrientation.mjs` — dry-run + `--commit` script; re-processes original (non-webp) files still in Storage with correct orientation; matches each to its recipe via greedy timestamp-proximity assignment (original upload timestamp vs recipe `created_at`); handles partial matches when one recipe has no original
- `fixOnePhoto.mjs` — targeted single-recipe fix by `--recipe <id>` and `--file <filename>`; useful for recipes owned by other users
- `sharp` added as `devDependency` — used by scripts only, never bundled into the Vite build

---
### v4.0 — Multiple photos per recipe (shipped ✓, 2026-09-04)

**Motivation:** first of three planned v4 features — see the "Mi Sazon app" Claude Project doc `HANDOFF_v4_planning.md` for the full plan (ingredient groups and named share links are still to come).

**Schema**
- `recipes.photos jsonb default '[]'` — new column, ordered array of Cloudinary URLs (`supabase_migration_photos.sql`, run once in the Supabase SQL editor)
- `photo_url` is unchanged and always kept in sync as `photos[0]` (or `null`) — every other place that reads `photo_url` (RecipeCards.jsx, CollectionDetail.jsx's collage) needed zero changes
- Migration backfills `photos = [photo_url]` for any existing recipe that already has a photo

**RecipeForm.jsx**
- `PhotoUpload` → `PhotoGridUpload`: horizontal thumbnail strip + trailing dashed "+" tile, replacing the old single "Add a photo / Change photo" control
- File input now has the `multiple` attribute; newly-picked files append to the strip as local blob previews
- First thumbnail carries a small "Cover" pill (bottom-left) — whichever photo is first becomes the recipe's cover; no separate "set as cover" control in v1, order comes from add/remove only
- Each thumbnail's trash-icon remove button matches the existing removal style exactly (same SVG, same circular dark overlay)
- On save: existing (already-uploaded) photo URLs pass straight through; new files are compressed (`compressImage`) and uploaded (`uploadToCloudinary`) in order, then written as `photos` (full array) + `photo_url` (`photos[0]`)

**Detail.jsx**
- Header image renders a swipeable horizontal-scroll carousel with dot indicators only when `recipe.photos.length > 1`; a single photo still renders exactly as before — no carousel chrome added for it
- Active dot tracked via `activePhoto` state, updated from the scroll container's `onScroll` (`handlePhotoScroll`, rounds `scrollLeft / clientWidth`)
- Owner's inline "Add photo" control (small circular button bottom-right once a photo exists, or the full-width `#EFEFED` zone when there are none) now accepts multiple files and appends to the gallery rather than replacing it; `handlePhotoUpload` loops the selection, uploading each before writing the combined array back to Supabase
- Removing an individual photo is still an Edit-flow-only action (via `PhotoGridUpload` in RecipeForm) — Detail only adds, matching the pre-v4 precedent where Detail's inline photo control was always additive/replace-only, never a remove

**Cloudinary**
- `uploadToCloudinary.js`: `public_id` suffix changed from `${publicId}_${Date.now()}` to `${publicId}_${Date.now()}_${random 6-char string}` — guards against collisions when several photos for the same recipe upload in quick succession

**Files changed**

| File | Status | Notes |
|---|---|---|
| `src/components/RecipeForm.jsx` | Modified | `PhotoGridUpload` component, multi-file state/upload |
| `src/components/Detail.jsx` | Modified | Carousel + dots, multi-file `handlePhotoUpload` |
| `src/utils/uploadToCloudinary.js` | Modified | Collision-proof `public_id` suffix |
| `supabase_migration_photos.sql` | **New** | Adds `photos` column + backfill |

**Post-ship fix (same day):** selecting a photo in RecipeForm crashed to a blank screen. Root cause: the new photo-picker generated its React `key` with `crypto.randomUUID()`, called inside a `setPhotos(prev => ...)` updater — React invokes that updater during the render phase, so the exception was a render-phase crash (unmounts the whole app with no error boundary in place), not just a failed event handler. `crypto.randomUUID` throws outside a secure context (HTTPS or `localhost`) — exactly the case for `vite.config.js`'s WiFi local-dev setup (`server.host: true`), where the app is reached over plain `http://<lan-ip>` from a phone. Fix: added a `newId()` helper (RecipeForm.jsx) that calls `crypto.randomUUID()` when available and falls back to a manual UUID v4 string otherwise; replaced both call sites (the new photo-key generator and the pre-existing `recipeId` generator in `handleSave`). Also hardened `Detail.jsx`'s `handlePhotoUpload` to wrap `compressImage()` in the same `try/catch` as the upload call, so a bad/corrupt image file can't leave `uploading` stuck `true` forever.

**Post-ship fix:** desktop couldn't navigate a multi-photo carousel — the dot indicators showed but there was no swipe gesture or scrollbar to act on (mobile touch-scroll worked fine, since swiping is native there). Fixed by making the dots clickable (`scrollToPhoto(index)`, calls `scrollTo` with smooth behavior on the carousel container) and adding hover-only prev/next arrow buttons, shown via a new `.carousel-arrow` CSS rule gated on `@media (hover: hover) and (pointer: fine)` so they stay hidden on touch-only devices where swipe already works.

**Post-ship addition:** capped recipes at `MAX_PHOTOS = 6` — a plain module-level constant duplicated in both `RecipeForm.jsx` and `Detail.jsx` (same pattern as the `DIETARY_FILTERS`/`MEAL_TYPE_FILTERS` constants that must match between `Browse.jsx` and `RecipeForm.jsx`). In `RecipeForm.jsx`'s `PhotoGridUpload`, the "+" add tile disappears at the cap and a `"n/6 photos"` hint replaces the old cover-only note; `handlePhotosAdded` clamps a multi-file selection to whatever room is left rather than rejecting the whole batch. In `Detail.jsx`, the owner's "add more photos" button hides at the cap and `handlePhotoUpload` clamps the same way.

**Known issues / watch points**
- No reorder control for photos yet (append-only order); no "remove from Detail" — both by design for v1, see `HANDOFF_v4_planning.md`
- No optional "N photos" badge on masonry cards yet — flagged as a nice-to-have, not built

---

### v4.1 — Ingredient groups (shipped ✓, 2026-09-04)

**Motivation:** second of the three planned v4 features (see `HANDOFF_v4_planning.md`) — lets a recipe with e.g. a main dish and a sauce show two separate ingredient lists instead of one flat one.

**Schema:** no new column. Each item in the existing `ingredients` jsonb array gained one more optional key: `group` (string, e.g. `"Sauce"`), absent/`null` for ungrouped items. `scaleIngredient.js` only ever reads `amount`, so scaling is completely unaffected. A recipe with no `group` keys at all — every recipe that existed before this shipped — behaves exactly as before.

**RecipeForm.jsx**
- Ingredient editing state changed from a flat array to `ingredientGroups`: `[{ id, label, items: [{ name, amount, optional }] }]`. `groupsFromFlat()` reconstructs this from a recipe's flat `ingredients` on load, bucketing by each item's `group` in order of first appearance — a legacy recipe collapses into exactly one group with an empty label.
- The group-name input and its "Remove group" button only render once `ingredientGroups.length > 1` — so the form looks completely unchanged for a recipe that only ever has one list. Clicking **"+ Add ingredient group"** (a dashed-divider link below the ingredient list) is what first reveals them, for both the original group and the new one.
- No drag-reorder for groups — matches the ingredient-row UX, which also has no reorder. Delete and re-add to change order if ever needed.
- `newId()` (already added for photos) is reused for group ids — same insecure-context-safe UUID helper.
- On save, `ingredientGroups.flatMap(...)` flattens back to one array, stamping each item with `group: label.trim() || null`.

**Detail.jsx**
- New `bucketByGroup()` groups the flat `ingredients` array the same way, by order of first appearance.
- `IngredientCard` now maps over the resulting groups: each with a label renders it as a heading (`var(--font-display)`, `0.95rem`, weight 600 — a step up from the uppercase micro-labels, since a group name like "Sauce" reads more like a section title than a filter tag) above its own required/optional split; the unlabeled default group renders with no heading, identical to pre-v4.1 output.
- Scaling, the ⚠ unscalable icon, and the required/optional split are all untouched — they just now run per-group instead of over one flat list.

**Files changed:** `src/components/RecipeForm.jsx`, `src/components/Detail.jsx`. No new files, no migration.

---

### v4.2 — Recipe name in the share URL (shipped ✓, 2026-09-04)

**Motivation:** third and final planned v4 feature (see `HANDOFF_v4_planning.md`) — share links go from `/recipe/<uuid>` to `/recipe/<name-slug>/<uuid>`, e.g. `/recipe/chicken-tikka-masala/3f9a1c2e-...`.

**New file: `src/utils/slugify.js`** — pure function, `slugify(name)`: `.normalize('NFKD')` to split accented characters into base + combining mark, strips the combining marks (`\u0300`–`\u036f`) so "é" becomes "e" rather than being dropped, lowercases, replaces every run of non-`a-z0-9` characters with a single hyphen, trims leading/trailing hyphens. A name with no latin/ascii-reducible characters at all (e.g. pure CJK) slugifies to `''`.

**`Detail.jsx`** → `handleCopyLink`: builds the slug from `recipe.name` and only inserts it (with a trailing `/`) when non-empty — `` `${origin}/recipe/${slug ? `${slug}/` : ''}${recipe.id}` `` — so a recipe whose name slugifies to nothing still gets a valid `/recipe/<uuid>` link instead of a broken `/recipe//<uuid>`.

**`App.jsx`** → the share-link regex parsed on mount changed from `^/recipe/([0-9a-f-]{36})$` to `^/recipe/(?:[^/]+/)?([0-9a-f-]{36})$`. The slug segment is optional and is never read back out for anything — only the UUID (always the last segment) is used to look up the recipe. Verified against both formats plus edge cases (trailing slash, garbage, empty double-slash) with a quick Node script before shipping.

**Why this is safe:**
- Every link already shared (`/recipe/<uuid>`, no slug) keeps resolving — the regex still matches with the slug segment absent.
- Renaming a recipe after sharing doesn't break the old link — the slug was never authoritative.
- No DB migration, no slug uniqueness/canonicalization needed — it's generated fresh from `recipe.name` every time a link is copied, never stored.

**Files changed:** `src/utils/slugify.js` (new), `src/components/Detail.jsx`, `src/App.jsx`.

---

**Post-ship fix (v4.0 follow-up):** the small "+" button added to the carousel corner (for a recipe that already has a photo) never actually did anything — the hidden `<input type="file">` it clicked only existed in the *other* branch of the photo/no-photo ternary (the empty-state one), so once a recipe had a photo, `photoInputRef.current` was always `null` and the click silently no-opped. Removed the button entirely rather than wiring up a second hidden input: Detail's inline photo control is now scoped to its original purpose — adding the *first* photo to a recipe that has none — and adding more once a recipe already has at least one goes through Edit (`RecipeForm.jsx`), which was always the fully-working path anyway. `handlePhotoUpload`, `uploading`, `photoInputRef`, and `MAX_PHOTOS` are all still used by that empty-state button; nothing else changed.

**Post-ship enhancement (v4.0 follow-up) — desktop "see all photos" layout:** below the `lg` breakpoint (1024px, same cutoff the rest of the app already uses for its own desktop treatment), the photo header is unchanged — same swipeable carousel, dots, and hover arrows. At `lg` and up, when a recipe has 2+ photos, it now shows all of them at once instead of one at a time (`className="hidden lg:block"` sibling to a `className="lg:hidden"` wrapper around the existing carousel markup — both driven by Tailwind's default breakpoints, no JS viewport detection). The dots and prev/next arrows are hidden at `lg` and up (`lg:hidden` added alongside the existing `.carousel-arrow` class) since they control the now-hidden carousel and would otherwise float uselessly over the grid.

**Post-ship saga (v4.0 follow-up) — desktop grid, four rounds:** round 1 built one rule for every count ≥3 (cover on the left + remaining photos in a 2-column grid on the right, last photo spanning both columns when the remaining count is odd) — reported as "does not work for 4 photos or more." Round 2 assumed this was a symmetry problem and special-cased 4 and 6 photos as plain equal grids (2×2 / 3×2) with no cover — but the user then reported a *different* recipe with 6 photos rendering only 3, with the mobile carousel's dots and arrow visibly present on a screenshot taken on a maximized, 100%-zoom, 1440px-wide browser window. Live DevTools checks (`window.matchMedia('(min-width: 1024px)').matches`, computed `display`/`marginLeft` on the actual elements) walked through confirming desktop width, confirming the media query matches, ruling out zoom, and ruling out stale HMR (persisted through a hard reload) — and then, on the *next* check, everything suddenly read correctly (`lg:mx-10` margin at 40px, the grid at `display: block`, the carousel at `display: none`). That dead end was a real but separate hiccup (likely a transient stale Vite style-injection state); round 3 reverted to the round-1 cover+grid design since the user explicitly wanted "all 6 visible, first one a bit bigger." Round 4 then hit the *actual* bug, visible in a screenshot: 2 of 6 photos cut off mid-image at the bottom of the card. Root cause: the "remaining photos" grid panel (`display: grid, gridTemplateColumns: repeat(2, 1fr), gridAutoRows: '1fr'`) had no explicit height of its own — it relied on flex "stretch" from its parent row for its cross-size, and CSS grid items default to `min-height: auto`, which resolves to the *content's* natural size when the percentage-height chain is ambiguous like this. With real (non-flat-color) photos, each `<img style={{height:'100%'}}>` fell back to its natural aspect-ratio height instead of 1/3 of 420px, so the grid's true content height blew past the intended 420px and the excess (rows 2 and 3) got sliced off by the outer `overflow: hidden` wrapper. A synthetic Playwright reproduction with flat colored `<div>`s never caught this — divs have no intrinsic size to trigger the quirk, only real `<img>` content does, which is why the earlier "it should work" verification was wrong. Fix: explicit `height: '100%'` on the grid container plus `minHeight: 0` on it and every image inside it, forcing the grid to actually respect its 420px budget instead of sizing off image content. **Lesson for next time a nested flex/grid photo layout misbehaves: verify with real, varying-aspect-ratio images, not flat color blocks — and check for a missing explicit height anywhere a grid or flex child's cross-size is left to "stretch" implicitly.**

**Post-ship hardening:** once every photo displayed correctly on desktop, the carousel's dots and prev/next arrows became pure clutter there (all photos are already visible at once, nothing to page through) — asked to be hidden on desktop only, kept on mobile. They already carried `lg:hidden`, but given this exact class had one unexplained episode earlier in this same session (see above), that alone wasn't good enough to promise as "already fixed." Added a JS-level backstop: `isDesktopPhotoView` state (`useState` + a `window.matchMedia('(min-width: 1024px)')` listener in a `useEffect`) additionally gates the dots and both arrow buttons, so they can never render on desktop even if a CSS class fails to apply for some reason. Mobile behavior (`lg:hidden`, `.carousel-arrow`) is untouched — this is a second, independent guard on top of the existing one, not a replacement.

### v4.3 — Migrate photo storage from Cloudinary to Cloudflare R2 (shipped ✓, commit `6580486`, 2026-09-18)

**Motivation:** Cloudinary's bandwidth usage had already hit 118% of the 25-credit free-tier allowance in a 30-day window (29.71 GB bandwidth, pulled directly from the Cloudinary dashboard), with a $99/mo plan as the only way to keep growing on that platform. Cloudflare R2 gives free, unlimited egress at any scale — it removes the bandwidth cost problem structurally instead of just buying more headroom. AWS S3 was ruled out for the same reason Cloudinary was a dead end: S3 still meters egress (~$0.09/GB), so it would eventually recreate the exact same cost curve.

**What moved:**
- New file `api/presign-upload.js` — Vercel serverless function (Node, AWS SDK v3 `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` configured against R2's S3-compatible endpoint). Generates a 60-second presigned PUT URL per upload so the R2 secret keys never reach the browser. Validates content type against a small allowlist (webp/jpeg/png), builds the object key server-side, sets `CacheControl: public, max-age=31536000, immutable` on the PutObjectCommand.
- New file `src/utils/uploadToR2.js` — drop-in replacement for `uploadToCloudinary.js`, same `uploadToR2(blob, publicId) -> Promise<string>` signature. Calls the presign endpoint, then PUTs the blob directly to the returned URL.
- `RecipeForm.jsx`, `Detail.jsx` — swapped the `uploadToCloudinary` import/call for `uploadToR2`; nothing else in either upload flow changed (still `compressImage()` first, same call sites).
- `Browse.jsx`, `RecipeCards.jsx` — added `loading="lazy" decoding="async"` to the masonry grid card photos (the highest-traffic view, most of it off-screen while scrolling) to cut wasted bandwidth. Detail view's hero/gallery photos were deliberately left eager, since lazy-loading an already-in-viewport LCP image can hurt perceived load time for no benefit.
- New file `scripts/migrateCloudinaryToR2.mjs` — one-time migration script (`--dry-run` supported). For each recipe still holding a `cloudinary.com` URL anywhere in `photo_url`/`photos`, downloads the original, re-compresses through `sharp` using the exact same settings as `compressImage.js` (1800px longest edge, WebP quality 82), uploads to R2, and rewrites `photos`/`photo_url` — preserving array order by writing to `newUrls[index]` rather than pushing, and never touching any recipe but the one it just downloaded from (no separate matching/pairing step, unlike the older `fixPhotoOrientation.mjs`, which had real matching bugs). Old Cloudinary files are left alone, never deleted by this script.
- `package.json` — added `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`.

**Cloudflare setup (one-time, done in the dashboard, not in code):** bucket `mi-sazon-photos` created (Automatic/Eastern North America, Standard class), Public Development URL enabled, CORS policy allowing `GET/PUT/HEAD` from `localhost:5173`, the production Vercel domain, and `*.vercel.app` previews. Account-scoped API token created with Object Read & Write permission, scoped to just this one bucket.

**Migration result:** ran once against production — all 110 recipes that had a photo were confirmed migrated (0 remaining on `cloudinary.com`, checked against every one of the 190 rows in the table, not a sample). That first real run happened before the `sharp` re-compression step above existed yet, so the migrated files kept whatever format they already had (`.png`/`.jpg`/`.webp` mixed) rather than being normalized — acceptable, since every photo had already been through the browser-side `compressImage()` step at its original upload time, long before Cloudinary was ever involved. Decision: leave those as-is rather than re-touch all 110 again; the thing that actually mattered (new uploads being optimized) was independently verified by reading the current `RecipeForm.jsx`/`Detail.jsx` code path.

**Verified before calling this done:**
- Every recipe's `photo_url`/`photos` resolves to `.r2.dev`, zero to `cloudinary.com`, full-table check (not a sample)
- No other table/column in the schema stores a photo/avatar/cover-image URL — `recipes.photo_url`/`photos` are the only place a Cloudinary reference could have been hiding
- New-upload compression path (`compressImage()` → `uploadToR2()`) untouched by this migration, confirmed by reading both call sites directly

**Files changed:** `api/presign-upload.js` (new), `src/utils/uploadToR2.js` (new), `scripts/migrateCloudinaryToR2.mjs` (new), `src/components/RecipeForm.jsx`, `src/components/Detail.jsx`, `src/components/Browse.jsx`, `src/components/RecipeCards.jsx`, `package.json`/`package-lock.json`. `src/utils/uploadToCloudinary.js` and the `VITE_CLOUDINARY_*` env vars were left in place, unused, in case of rollback.

**Known issues / watch points**
- `r2.dev` is Cloudflare's shared public dev URL, explicitly rate-limited and "not recommended for production" per their own dashboard warning. Fine at current traffic; if it ever becomes a bottleneck, the fix is pointing a custom domain at the bucket (needs Mi Sazón to have a custom domain first — currently only on `my-recipes-sigma.vercel.app`).
- The 110 already-migrated photos are not uniformly re-compressed WebP — mixed original formats/sizes, left that way deliberately (see migration result above). A follow-up normalization pass was offered and declined for now.

### v4.4 — Fix R2 photo uploads (shipped ✓, 2026-10-02)

**Motivation:** after the v4.3 migration, saving photos failed everywhere. The v4.3 upload path had only been verified by reading the code, never by actually uploading a photo, so none of this surfaced until the first real use.

**Root causes (three separate problems, found in this order)**
1. **Default checksum baked into the presigned URL.** `@aws-sdk/client-s3` ≥ 3.729 adds `x-amz-checksum-crc32` + `x-amz-sdk-checksum-algorithm` to presigned PUT URLs by default. The checksum is computed over the *empty* body at presign time (`AAAAAA==`), so R2 rejects the real file when it's PUT. Fix: `requestChecksumCalculation: 'WHEN_REQUIRED'` and `responseChecksumValidation: 'WHEN_REQUIRED'` on the `S3Client` in `api/presign-upload.js`. Verified by generating a presigned URL with dummy credentials before and after — the checksum params disappear.
2. **R2 CORS didn't list the origin in use.** The browser PUTs straight to `*.r2.cloudflarestorage.com`, so the page's exact origin must be in the bucket's CORS `AllowedOrigins`. Symptom: `Failed to fetch` (Chrome) / `Load failed` (Safari) with *no* HTTP status, and a console line "blocked by CORS policy… No 'Access-Control-Allow-Origin' header". Origins are matched exactly — `localhost:5173`, `127.0.0.1:5173`, a LAN IP like `http://192.168.x.x:5173`, `my-recipes-sigma.vercel.app` and the production domain **`https://misazon.app`** are all different origins. Fixed by adding `https://misazon.app` (and `https://www.misazon.app` if used).
3. **Stuck "Saving…" button.** In `RecipeForm.jsx`'s `handleSave`, `compressImage()` was called *outside* the `try/catch`, so a photo the browser couldn't process threw out of the function before `setSaving(false)` ran. The button stayed on "Saving…" with no message. Fix: compression moved inside the `try`; the Supabase insert/update is also wrapped so `saving` always resets.

**Other changes**
- `src/utils/uploadToR2.js`: `fetchWithTimeout()` — 20 s for the presign call, 60 s for the PUT; a stall now rejects with "Upload timed out" instead of hanging.
- `src/utils/compressImage.js`: 30 s timeout if an image neither loads nor errors.
- `RecipeForm.jsx`: the upload error message now includes the real reason in brackets, e.g. `Failed to upload one or more photos (R2 upload failed (403))`.
- `Detail.jsx`: a failed upload now shows a toast with the reason (it used to fail silently).
- `vite.config.js`: `server.proxy` forwards `/api` to `https://my-recipes-sigma.vercel.app`. Plain `npm run dev` doesn't run the `api/` serverless functions, so local uploads always failed ("Failed to get upload URL"). Dev-only. Uploads from local dev therefore go to the production R2 bucket and use the deployed function's keys. Alternative: `vercel dev`.

**Files changed:** `api/presign-upload.js`, `src/components/RecipeForm.jsx`, `src/components/Detail.jsx`, `src/utils/uploadToR2.js`, `src/utils/compressImage.js`, `vite.config.js`.

**Debugging notes for next time**
- `Failed to fetch` / `Load failed` with no status = the request was blocked or never completed. Check DevTools Console for CORS first, then Network to see whether `presign-upload` or the `r2.cloudflarestorage.com` request is the red one.
- Test on the *same origin* the failing device uses (e.g. open `https://misazon.app` on the desktop) to get a readable console error instead of guessing from a phone.
- Any new domain or test address (custom domain, preview URL, LAN IP) must be added to the R2 CORS policy. For auth emails/password reset, also add it to Supabase → Authentication → URL Configuration → Redirect URLs.
- The `X-Amz-SignedHeaders` on the presigned URL is `host` only, so the `CacheControl` set in `PutObjectCommand` is **not** applied to uploaded objects (the browser doesn't send that header). Photos currently have no long-cache header; fixing it means sending `Cache-Control` from `uploadToR2.js` (and signing it server-side).

**Known issues / watch points**
- Safari can't export WebP from `canvas.toBlob`, so on iPhone `compressImage()` likely falls back to a (larger) PNG. Not a failure, but uploads are bigger than on desktop. A JPEG fallback when `blob.type !== 'image/webp'` would fix it.
- `allowed origins` in `api/presign-upload.js` (`ALLOWED_ORIGINS`) only controls CORS headers on the presign response, which the app doesn't need (same-origin `/api` call). It does not include `misazon.app`; harmless, but add it if the function is ever called cross-origin.

### v4.5 — Collections polish: add-to-another, covers, descriptions, new cards & grid (shipped ✓, 2026-10-12)

**Motivation:** collections worked but were bare — no way to add a recipe to a second collection from inside one, no covers or descriptions, cards looked unlike the recipe cards, and the grid stacked oddly.

**DB change (run once in the Supabase SQL editor — `supabase_migration_collection_details.sql`)**
```sql
alter table public.collections
  add column if not exists description text,
  add column if not exists cover_photo_url text;
```
Existing RLS on `collections` is per-row, so no policy changes. **The app selects these columns, so the migration must be run in any Supabase project before deploying this code.**

**Features**
- **"Add to another collection"** — first item in the recipe kebab menu (Detail.jsx) whenever the recipe is already in a collection; opens the existing `CollectionSheet` unchanged (all collections listed, current ones pre-checked, "＋ New collection" on top). Order: Add to another collection · Remove from collection · Make recipe private/public · Delete recipe. Liked/other users' recipes get a single item labelled "Add to another collection" when already in one, else "Add to collection".
  - New prop `fromCollection` on `Detail`. `App.jsx` tracks `detailFromCollection` and stores `fromCollection` in the history state (so back/forward restores it). `CollectionDetail` opens recipes with `openDetail(recipe, { fromCollection: true })`.
  - Saving the sheet when opened from a collection returns to that collection's grid (`onBack`), whether a collection was added or the current one unchecked. Saving with no changes just closes the sheet and stays on the recipe.
  - Toast names what changed: "Added to X" / "Removed from X" / "Collections updated" (several changes).
  - `isInAnyCollection` starts as `fromCollection` and the DB check can only upgrade it to `true` — a slow/empty lookup used to hide the menu item for some recipes.
  - Gotcha: "Remove from collection" still removes the recipe from **all** its collections (unchanged, `handleRemoveFromCollections`). Candidate follow-up: scope it to the current collection.
- **Collection cover photo** — chosen in the Edit modal from photos of recipes already in that collection (includes multi-photo `photos[]`). Stored as `collections.cover_photo_url`. "Default" = no cover.
- **Collection description** — optional, max 300 chars, edited in the Edit modal, shown on the card (3-line clamp) and under the title on the collection page.
- **Edit modal** — `CollectionNameModal` became `CollectionEditModal` (name, description, cover picker). The card menu item "Rename" is now "Edit". New-collection mode has name + description only (no recipes yet to pick a cover from).
- **Recipe count** was already on the card; it is now a frosted pill (top-left) on the card.
- **Nav "Add" menu** — the "Add recipe" button is now "Add" and opens a menu: "Add a recipe" / "Add a collection". The collection modal moved to page level in `Browse` so it works from any tab; creating a collection from another tab switches to My Collections.
- **Tab persists on refresh** — `App.jsx` initialises `activeTab` from the URL hash (`#mine|#favourites|#collections|#public`). Refreshing on a detail/collection/edit page still lands on My recipes.
- **"New collection / Tap to create" card** only shows when the user has zero collections.

**Collection card design (Browse.jsx `CollectionCard`)**
- With a cover: 2:3 photo card matching the recipe photo card — dark gradient (`OVERLAY_IMAGE`; taller/darker when a description exists), frosted kebab top-right (the count pill moved below the description in v4.6), "COLLECTION" eyebrow + Fraunces title + description in white at the bottom. Outer wrapper is `overflow: visible` so the kebab dropdown isn't clipped; an inner layer clips the image.
- Without a cover (default): compact content-height card on Dark Teal `#0C3D4E`, same structure as the no-photo recipe card (pill + kebab, spacer `minHeight: 28`, text). The old 2×2 photo collage was removed — `CollectionPhotoGrid` now only renders a cover.

**Layout fixes**
- **`.collection-grid`** (index.css) — *superseded in v4.6 by `MasonryGrid`; the CSS was removed*: a real CSS Grid, 2 → 3 → 4 columns (768 / 1024px), `align-items: start`. Used on the My Collections tab **and** inside `CollectionDetail`. Reason: CSS-columns masonry fills a column to the height of the tallest item, so short cards stacked in one column once card heights became mixed. My recipes / Liked / Explore still use `.masonry-grid`. (iOS Safari row-gap caveat from the masonry notes doesn't apply: `align-items: start` stops rows stretching.)
- **`html { scrollbar-gutter: stable }`** (index.css): the page shifted ~15px sideways when switching between a short page (no scrollbar) and a long one.

**Files changed:** `src/App.jsx`, `src/components/Browse.jsx`, `src/components/CollectionDetail.jsx`, `src/components/Detail.jsx`, `src/index.css`, `supabase_migration_collection_details.sql` (new).

**Debugging notes for next time**
- Files edited from outside the Mac (e.g. by Claude through the desktop bridge) may not trigger Vite's file watcher: if the UI doesn't reflect a change, stop and restart `npm run dev` and hard refresh.
- If the collections tab fails to load after deploying, the SQL migration above hasn't been run in that Supabase project.
- A stored `cover_photo_url` keeps showing even if its recipe is later removed from the collection (until the cover is changed in Edit).

**Ideas not done:** scope "Remove from collection" to the current collection; restore detail/collection pages on refresh; switch the My recipes / Liked / Explore grids to `MasonryGrid` (v4.6) if the same column-stacking appears there.

### v4.6 — Recipe photo section, masonry for collections, profile polish (shipped ✓, 2026-10-13)

**No DB changes.** Frontend only.

**Recipe detail (Detail.jsx) — photos**
- **Desktop (lg+), exactly one photo:** a compact photo section sits **above** the title inside the header card — the photo in a 2:3 tile (255px wide ≈ 75% of the earlier 340px design, so the recipe title stays above the fold) and, for the owner, a dashed "Add more photos" tile beside it. Other users' recipes show the photo only. Below `lg` the original full-width 260px banner is unchanged.
- **"+ Add photos" button on every breakpoint** (owner only, hidden at the 6-photo cap): a frosted pill at the top-left of the banner / carousel / multi-photo desktop grid. Heart stays top-right. All controls share one hidden `<input type="file" multiple>` (`photoInputRef`) and `triggerAddPhotos()` → `handlePhotoUpload` (appends to `photos`, keeps `photo_url = photos[0]`, cap `MAX_PHOTOS = 6`). The no-photo state keeps its own input/zone.
- Design history (so it isn't retried blindly): a side-by-side layout (photo left/right of the text, full-bleed panel) was built and rejected as "broken"; the final design is photos on top, title below. Two or more photos still use the existing desktop grid.

**Collections**
- **`src/components/MasonryGrid.jsx` (new):** JS masonry with the same breakpoints as `.masonry-grid` (2 → 3 @768 → 4 @1024, 12px gap). Each item goes into the **shortest column** using a per-item `estimateHeight(item, colWidth)` — no blank gaps under short cards and no "short cards stacked in one column when there are few items" (the CSS-columns problem). Used by the My Collections tab and by `CollectionDetail`. Photo cards estimate `w × 1.5`; compact cards use a fixed estimate, so column bottoms can be slightly ragged (never holes). My recipes / Liked / Explore still use CSS `.masonry-grid`.
- The "New collection" empty-state card is now an item in the same `MasonryGrid` (`isNewCard`), shown only when there are zero collections.
- **Collection card:** the recipe count is no longer a pill at the top — it is now below the description in the same style as the dietary label on recipe cards (`0.72rem`, weight 600, `rgba(255,255,255,0.8)`). Top row holds only the kebab (right-aligned).

**Profile (Profile.jsx)**
- Desktop: the Username and Password cards sit side by side (`lg:grid lg:grid-cols-2`, equal height); mobile keeps the stacked order.
- "Save username" / "Update password" buttons hug their label (`btnHug`) instead of full width.
- **Errors instead of disabled buttons:** the buttons are only disabled while saving. Submitting now shows what to fix — username: empty, unchanged, invalid format/length, taken, or "still checking"; password: empty new password, empty confirm field (existing <8 chars and mismatch messages kept). Removed `canSaveUsername`.

**Files changed:** `src/components/Detail.jsx`, `src/components/Browse.jsx`, `src/components/CollectionDetail.jsx`, `src/components/Profile.jsx`, `src/components/MasonryGrid.jsx` (new), `src/index.css` (removed `.collection-grid`).

**Ideas not done:** "Remove from collection" still removes from all collections; detail/collection pages don't restore on refresh; the desktop single-photo section is left-aligned (empty space to its right on wide screens) — could centre or add content beside it.

### v4.7 — Recipe page: byline with dates, original-creator credit, key-facts band (shipped ✓, 2026-10-13)

**No DB changes.** Frontend only (`src/components/Detail.jsx`, `src/App.jsx`).

**Byline under the recipe title (Detail.jsx)**
- Shown for **every** recipe, not just other people's: `by @username · Added on Oct 13, 2026` (`toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })`, via `fmtDate`). Either half is omitted if its data is missing; the `·` only appears when both exist.
- Own recipes: username comes from a new `username` prop on `Detail` (App passes its `profiles`-sourced `username`, never `user_metadata`). Other users' recipes use `recipe.author_username`. Date = `recipe.created_at`.
- **Saved copies of someone else's recipe** (`isOwner && recipe.copied_from`, called `isCopy`): line 1 credits the **original creator** and the **original's** date — `by @originalcreator · Added on <original created_at>`; line 2 reads `Added to my recipes on <copy created_at>`. Never shows the copier's own name as author. The existing `fetchOriginalAuthor` effect now also loads the original's `created_at` (`originalDate`).
- Limitation: if the original was deleted or made private, RLS hides it, so the creator and original date are omitted and only the "Added to my recipes on" line shows. Fix would be to snapshot the creator username/date onto the copy at save time (`handleAddToMyRecipes`) — needs new columns. The older italic "Original recipe by @x edited by you" note (shown when `is_modified`) is unchanged, so edited copies name the creator twice.

**Key-facts band**
- Total time, Prep time, Serves (− / + stepper + Reset) and Cuisine are now separate groups: small-caps label (`factLabel`, matches the meal-type eyebrow) over a larger bold value (`factValue`), framed by top/bottom hairlines. `totalTimeText` / `prepTimeText` no longer include the "Total time:" / "Prep time:" prefixes (labels are separate).
- Desktop: one row, groups divided by thin left borders (`lg:ml-6 lg:pl-6 border-l`; first group has none). Mobile: the same single row (tighter `ml-3 pl-3`, values `0.95rem`) so total / prep / serves fit on one line; Cuisine is its own full-width row on mobile (`basis-full`) and sits in the row on desktop. Groups are conditional on data existing.

**Spacing tweaks (halved):** photo → meal-type label margin 20px → 10px (22 → 11 on the desktop single-photo row, and the owner "Add photo" strip); meal-type label → title 8px → 4px.

**Files changed:** `src/components/Detail.jsx`, `src/App.jsx` (passes `username` to `Detail`).

**Ideas not done:** snapshot original creator + date onto copies at save time so credit survives deletion/privatising of the original; drop the redundant "edited by you" note now the byline credits the creator.

### v4.8 — Languages: English, Français, Español (staged, 2026-10-17)

**What shipped:** The whole UI can be shown in English, Canadian French (informal "tu") or neutral Latin American Spanish. The choice lives in **Profile & settings → Language** and is saved in `profiles.language` (Supabase), so it follows the user across devices. Before sign-in (or if null) the browser language is used.

**DB (run once):** `supabase_migration_language.sql`
`alter table public.profiles add column if not exists language text check (language in ('en','fr','es'));`
Without it the selector shows "couldn't save" and rolls back; everything else still works.

**Architecture (zero dependencies):**
- `src/i18n/index.jsx` — `I18nProvider` (wraps `<App/>` in `main.jsx`), `useI18n()` → `{ lang, setLang, t, formatDate }`, module-level `translate()` for non-React code, `tagLabel(t, group, value)`, `LANGUAGES`.
- `src/i18n/locales/*.js` — auto-merged via `import.meta.glob`. Each file `export default { en:{}, fr:{}, es:{} }`. Files: profile, auth, app, browse, tags, collection, detail, form.
- Flat dotted keys, `{param}` interpolation, plurals via `key_one` / `key_other` + `t(key, { count })`. Fallback: active language → English → the key itself.
- Diet / meal-type values stay **English in the DB**; only labels are translated (`tag.dietary.*`, `tag.meal.*`).
- Dates use `formatDate` (en-US / fr-CA / es-419).

**Adding a string:** add the key to the right locale file in all three languages, then use `t('key')`. Keep en/fr/es key parity (a quick node script comparing keys per file is how it was verified).

**Known limitations:**
- Supabase auth emails (confirmation, reset) are configured in the Supabase dashboard and stay English.
- Recipe content written by users (names, steps, notes) is not translated.
- Error text coming straight from Supabase / the upload API (`err.message`) stays English.
- Translations have not had a native-speaker review yet.
- Time units show `h` / `m` in the form's time boxes (cards and detail use `min` in fr/es).

### v4.9 — Paste ingredients (staged, 2026-10-17)

**What shipped:** In the recipe form, **Paste ingredients** (top-right of the Ingredients card) opens a dialog: paste one ingredient per line → **Preview** shows each line split into Amount + Ingredient, with Optional checkbox, remove (×) and editable group names → **Add N ingredients**.

**Behaviour:** an untouched/empty list is replaced; a single unlabeled pasted group is appended to the last existing group; labeled groups ("Sauce:") are appended as new groups. Lines ending in `:` become group labels.

**Parser** (`src/utils/parseIngredients.js`, rule-based, no network): handles fractions (`1 1/2`, `½`), ranges (`2-3`), decimals, `1 (14 oz) can`, "to taste"/"au goût"/"al gusto", "a pinch of", `(optional)`, bullets/numbering, and EN/FR/ES units. Unparseable lines (e.g. "Juice of 1 lemon") go whole into the name with an empty amount. Amount stays a single text field (quantity + unit) to match the existing `{ name, amount, optional }` schema and `scaleIngredient`.

**Files:** `src/utils/parseIngredients.js`, `src/components/PasteIngredientsModal.jsx`, `src/i18n/locales/paste.js`, `RecipeForm.jsx`. No DB changes.

**Ideas not done:** AI fallback for lines the rules can't split; same paste flow for steps.

### v4.10 — Owner-only app dashboard (staged, 2026-10-20)

**What shipped:** Profile & settings shows an **Admin → App dashboard** card, but only for admin accounts. The dashboard lists every account: username, **email**, sign-up date, recipes (and how many are public), likes given, collections — with sortable columns and headline totals (accounts, new this week, recipes, public recipes, likes, collections). English only.

**Security model (all in the database — hiding the button is cosmetic):**
- `public.admins` table (RLS on, no policies → the app can't read or edit it). Seeded with the account whose email is `juansterthemonster@gmail.com`.
- `admin_user_stats()` is `SECURITY DEFINER`, raises "not authorized" unless `auth.uid()` is in `admins`, and reads `auth.users` for email + sign-up date. `is_admin()` only decides whether to show the menu item.
- To add another admin later: `insert into public.admins (user_id) select id from auth.users where email = '...';`

**Run once:** `supabase_migration_admin_dashboard.sql` in the Supabase SQL editor. Without it the card never appears and nothing else changes.

**Files:** `supabase_migration_admin_dashboard.sql`, `src/components/AdminDashboard.jsx`, `App.jsx` (`isAdmin` state via `rpc('is_admin')`, `view === 'admin'`, `#admin` history entry), `Profile.jsx` (admin card).

### v4.11 — Admin: new-recipes feed (staged, 2026-10-22)

**What shipped:** The admin dashboard has a **New recipes** card (latest 10): recipe name, author `@username` + email, date/time, tags for *public* and *saved from another recipe* (copies), and a **NEW** badge on anything added since the admin last opened the dashboard. The Profile page's **App dashboard** button shows an "N new" badge.

**How "new" works:** the last-opened time is kept in this browser's `localStorage` (`sazon_admin_last_seen`, `src/utils/adminSeen.js`), so it is per-browser. The badge count is refreshed each time the admin lands on Profile (`App.jsx`, `adminNewCount`).

**DB (run once, after the v4.10 migration):** `supabase_migration_admin_recent_recipes.sql` — `admin_recent_recipes(p_limit)`, `SECURITY DEFINER`, same `admins` check as the user table.

**Not built:** push/email alerts (would need a database trigger or webhook + an email/push service).

### v4.12 — Explore: "Latest recipes added" + new-recipes dot (staged, 2026-10-22)

**What shipped:**
- Top of **Explore**: "Latest recipes added" — the 4 recipes most recently **made public** (not most recently created). Hidden while a search or any filter is active. Each recipe appears once: the "All recipes" grid below skips the 4 shown above.
- A dark-teal dot beside the **Explore** tab text when someone else has made a recipe public since this user last opened Explore. Opening Explore clears it. Your own recipes never trigger it.

**DB (run once):** `supabase_migration_explore.sql`
- `recipes.made_public_at` (backfilled from `created_at` for existing public recipes) + trigger `recipes_set_made_public_at` that stamps it when a recipe is inserted as public or switched private → public.
- `profiles.explore_seen_at` — last time the user opened Explore (so the dot is right on every device). A null value is initialised to "now" so new users don't see a dot for old recipes.
- Tolerant of the migration not being run: before it, "latest" falls back to `created_at` and the dot stays off.

**Code:** `Browse.jsx` (`exploreSeenAt` state/effects, `latestPublic` / `pubRest`, `TabBar dots` prop), `browse.js` locale keys `explore.*`.

### v4.13 — Fixes: delete recipe, error toasts, Explore row, session notes (staged, 2026-10-22)

- **Delete recipe was silently failing.** `Detail.jsx handleDelete` never checked the result. Root cause in the live DB: `recipes_copied_from_fkey` was *not* `on delete set null` (docs said it was), so deleting a recipe that anyone had copied was refused. **DB fix (run once, already applied):**
  `alter table public.recipes drop constraint if exists recipes_copied_from_fkey; alter table public.recipes add constraint recipes_copied_from_fkey foreign key (copied_from) references public.recipes(id) on delete set null;`
  Code now removes `collection_recipes` links first, then deletes with `.select('id')` and treats an error **or zero deleted rows** (e.g. RLS) as failure: red toast + `console.error('Delete recipe failed:', …)`. Technical reason is logged, not shown to the user.
- **Error toasts:** `showToast(title, type = 'success')` in `App.jsx`; pass `'error'` for the red variant (`#FFF0F0` bg, `#F5BABA` border, `#A03030` text — same as inline error blocks). Used for delete failure, photo upload failure, language save failure. `Toast.jsx` reads `message.type`.
- **Admin New-recipes card** (v4.11) trimmed to the latest **10**, username only (no email), non-public recipes tagged "· private".
- **Explore "Latest recipes added"** (v4.12) always renders as **one row**: 4 across on desktop, 3 on tablet, ~2 on phones with sideways scroll (`pill-row` scrollbar-hiding class, widths `calc((100vw-44px)/2)` / `calc((100%-24px)/3)` / `calc((100%-36px)/4)`).

**Things learned (read before next session):**
- The Cowork VM can't build with Vite when `node_modules` was installed on the Mac (`@rolldown/binding-linux-arm64-gnu` missing). Workaround used: copy `package*.json`, `index.html`, `vite.config.js`, `postcss.config.js`, `tailwind.config.js`, `eslint.config.js`, `public/`, `src/` to a scratch dir (e.g. `~/bc`), `npm ci`, then `npx vite build` / `npx eslint` there. Don't touch the real `node_modules`.
- Git from the VM leaves harmless `tmp_obj_*` warnings and sometimes a stale `.git/HEAD.lock`/`index.lock` (deleting is blocked): `mv` it aside instead (e.g. `mv .git/HEAD.lock .git/stale-head-lock-1`).
- Supabase SQL editor warns "destructive operation" for any `drop` — expected for the constraint swap; none of the feature migrations delete data.
- **Run order of SQL migrations added this stretch:** `supabase_migration_language.sql` → `supabase_migration_admin_dashboard.sql` → `supabase_migration_admin_recent_recipes.sql` → `supabase_migration_explore.sql`, plus the `recipes_copied_from_fkey` fix above.
- Ideas discussed, not built: cook mode, step timers, unit conversion, shopping list, import from URL/photo, ingredient search, private sharing, cooking log, data export, PWA install, trash/undo, push/email alerts for new recipes.

### v4.14 — Public Privacy Policy and Terms of Service pages (staged, 2026-10-22)

**What shipped:** `https://misazon.app/privacy` and `/terms` — public pages (no sign-in), English only, `src/components/LegalPage.jsx`. `main.jsx` checks `window.location.pathname` and renders `LegalPage` *before* `<App/>` (outside the i18n provider); `vercel.json` already rewrites every path to `index.html`. Links ("Privacy Policy · Terms of Service", translated via `legal.privacy` / `legal.terms` in `locales/app.js`) are in the sign-in/sign-up footer (`AuthShell`) and on Profile & settings.

**Why:** needed for the Google OAuth consent screen and the Play Store listing.

**Edit points:** contact address = `CONTACT_EMAIL` and date = `UPDATED` at the top of `LegalPage.jsx`. Draft content (not legal advice): data collected (account, recipes/photos/collections/likes, language, Explore last-seen), providers (Supabase, Cloudflare, Vercel, Google), admin access disclosure, deletion by email within 30 days, under-13 clause, governing law = Ontario, Canada.

**Still to do for the Play Store:** Google Play requires an account-deletion path — ideally an in-app "Delete my account" plus a public web page/URL for it; currently deletion is by emailing the contact address.

### v4.15 — Delete my account (staged, 2026-10-22)

**What shipped:** Profile & settings → Account card now has **Delete my account** (red outline) beside **Sign out**. It opens a confirmation modal: explains what is deleted (profile, all recipes incl. public, photos, collections, likes), "This cannot be undone", and requires typing **DELETE** (any case) before the red button enables. On success the user is signed out locally and sees "Your account has been deleted." (green notice on the sign-in screen, via `sessionStorage` flag `sazon_account_deleted`). Errors show inside the modal; details go to `console.error('Delete account failed:', …)`. Translated en/fr/es (the typed word stays `DELETE` in every language).

**DB (run once):** `supabase_migration_delete_account.sql` — `delete_my_account()`, `SECURITY DEFINER`, no arguments, acts only on `auth.uid()`; deletes `collection_recipes` → `collections` → `likes` → `recipes` → `profiles` → `admins` → `auth.users` explicitly (doesn't rely on cascades). Without the migration the modal shows the error message and nothing is deleted.

**Known gap:** photo files in Cloudflare R2 are **not** deleted by the function (R2 needs the server-side keys in `api/`). The Privacy Policy promises photos are removed from storage within 30 days, so either purge them by hand or build `api/delete-account.js` (verify the user's JWT with the Supabase service-role key, delete R2 objects by prefix, then call the same deletion). Recommended before relying on this for the Play Store.

**Also:** Privacy Policy text updated to describe in-app deletion (`LegalPage.jsx`). Play Store still wants a public web page URL describing how to request deletion — `/privacy` section 6 can serve, or add a dedicated `/delete-account` page.

### v4.16 — Continue with Google + username step (staged, 2026-10-22)

**What shipped:** "Continue with Google" button (with "or" divider) at the top of the sign-in / sign-up card (`AuthScreen.jsx`, `handleGoogle` → `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: origin + '/' } })`). Default implicit flow (tokens come back in the URL hash, same mechanism the password-reset links already use — `flowType` untouched). Google accounts arrive **without a username**, so `App.jsx` sets `needsUsername` (no profile row, or a row with empty username and no `user_metadata.username`) and renders `ChooseUsername.jsx` before the app: 3–20 chars, letters/numbers/`_`/`-`, unique (case-insensitive, stored lowercase), saved with `profiles.upsert`; "Sign out" link available. Existing email accounts are unaffected.

**Profile:** the Change-password card is hidden for accounts with no email identity (`hasPassword` from `session.user.identities`), i.e. Google-only accounts.

**Translations:** `auth.google`, `auth.or`, `auth.err.google`, `username.*` (en/fr/es).

**Explore redesign (v4.17):** the separate "Latest recipes added" row is gone. Explore is one `MasonryGrid` (shortest-column placement, so the first items land across the top row) sorted newest-made-public first (`made_public_at || created_at`), and the 4 newest public recipes overall get a NEW pill (`NewBadge`, `explore.new`) on their card, even when searching/filtering. The teal dot on the Explore tab is unchanged. `explore.latest`/`explore.all` strings are now unused. Admin dashboard: New recipes list shows both `public` and `private` tags; profile button renamed "Admin Dashboard".

**Explore dot fix (v4.17.1):** the dot only compared against recipes loaded at app start, so it never appeared while the app stayed open (e.g. the Android app). Browse now runs a light background check (`newestPublicAt`: newest recipe by others, on open / every 60 s / on focus or return to foreground) and opening Explore reloads the list if the dot was based on newer data than the list.

**Deferred until after Play production approval:** native Google sign-in inside the Android WebView app (Capacitor Google sign-in plugin + Supabase `signInWithIdToken`; needs an Android OAuth client in Google Cloud with the SHA-1 of the Play app signing key and the upload key). Until then Google-only users can set a password via "Forgot password" to log in inside the app. Decided against an email one-time-code login (redundant if native Google is built).

**Bottom nav behind the Android system bar (v4.29, needs the v6 app build):** in the app the page is now drawn UNDER the system navigation bar (gesture bar / buttons), so the translucent bottom nav (87% teal + 1px blur) continues all the way to the screen edge, like Spotify. Native side (`../sazon-android`, versionCode 6 / 1.3): `capacitor.config.json` → `SystemBars.insetsHandling: "disable"`; `MainActivity.java` sets `WindowCompat.setDecorFitsSystemWindows(false)`, transparent navigation bar with `setNavigationBarContrastEnforced(false)`, its own insets listener (decor view padded top/left/right by the system bars exactly like before so the status bar fix is unchanged; bottom NOT padded except by the keyboard height) and injects the CSS variable `--sazon-bottom-inset` (CSS px, 0 while the keyboard is open) on every insets change and page start/load. Web side: `SAFE_BOTTOM = var(--sazon-bottom-inset, env(safe-area-inset-bottom, 0px))` in `MobileNav.jsx` (bar padding, FAB offset, content clearance); bottom sheets (`BottomSheet`, Detail's sheet) float `bottom: var(--sazon-bottom-inset, 0px)` so the system icons never sit on white; screens WITHOUT the bottom nav get a solid teal strip (`body::after` in `index.css`, height = the variable, z-index 20, hidden while `html.bottom-nav-on` is set by `BottomNav`) so the light system icons stay readable on cream pages; `#root` gets bottom padding = the variable; toasts sit above the bar (`--toast-lift`). Without the variable (browsers, the old v5 app) everything falls back to the previous behaviour, so the website can deploy before the app build. Icons stay light (SystemBars style DARK). If the bottom looks wrong on a device: first check `--sazon-bottom-inset` in a remote-debugging console; to roll back, set `insetsHandling` back to default and restore the old MainActivity (`public class MainActivity extends BridgeActivity {}`).

**Skeleton loaders (v4.28):** `components/Skeletons.jsx` — `RecipeGridSkeleton` (12 placeholders in an uneven mix of photo-style 2:3 cards and white no-photo cards, with fake pill/heart/eyebrow/title/tag shapes, in the same `.masonry-grid` so nothing jumps), `CollectionGridSkeleton` (Collections tab) and `DetailSkeleton` (shared-recipe page for signed-out visitors, replacing a blank screen). Shimmer = `.skeleton` in `index.css` (turned off with `prefers-reduced-motion`). `Browse` shows them only when `loading && !hasData` (first load); a background reload with lists already on screen no longer swaps them for a "Loading" box. Skeletons have `role="status"` + `aria-label` (`browse.loading`).

**Short share links + link previews (v4.27):** share links are now `misazon.app/recipe/lemon-chicken-k7x2` — a cosmetic name (max 50 chars) + the recipe's 4-character `recipes.short_code` (a–z0–9, unique index; assigned by a BEFORE INSERT trigger so copies get their own fresh code; `gen_short_code()` is SECURITY DEFINER so uniqueness also covers other people's private recipes; `supabase_migration_short_codes.sql` adds the column, backfills, creates index + trigger). `App.jsx` accepts `/recipe/:id`, `/recipe/:slug/:id` (older links) and `/recipe/:slug-:code` / `/recipe/:code`, looking up by `id` or `short_code` (public recipes only). `Detail.handleCopyLink` builds the new link when `recipe.short_code` exists, else the older format. Link previews: `vercel.json` rewrites `/recipe/*` to `api/recipe-preview.js` ONLY when the user-agent is a preview crawler (WhatsApp, Facebook/iMessage, Twitter, Slack, Telegram, LinkedIn, Discord, Pinterest, Googlebot, …; ONLY specific crawler names — loose words like "Google" also match in-app browsers such as Instagram's on Pixel phones and showed them the bare preview page); the function reads the PUBLIC recipe via the Supabase REST API with the anon key (env `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) and returns og:/twitter: tags plus a 192px `<link rel="icon">` (so WhatsApp's small site icon isn't the blurry favicon.ico) (title "Name · Mi Sazón", description max 200 chars, image = the `_960.webp` thumbnail, cached 5 min); private/unknown recipes get generic site tags. `index.html` now has site-wide og:/twitter: fallback tags (image `/icons/icon-512.png`). Test with the Facebook Sharing Debugger or opengraph.xyz after deploying (they may cache old results; use "Scrape again").

**Phone navigation (v4.26):** below 768px (`utils/useIsPhone.js`; larger screens keep the old layout) Browse shows a bottom tab bar instead of the tab row: `components/MobileNav.jsx` → `BottomNav` (4 rounded 2.2-stroke icon tabs on a translucent brand-teal bar (rgba(12,61,78,0.87) + 1px backdrop blur, so cards show faintly through while scrolling) (active: #E3EED6 pill at 60% opacity + teal icon, cream bold label; inactive: 70% cream), labels from `bnav.*` in `i18n/locales/bottomnav.js`, Explore "new" dot kept, hides while a text field is focused so it doesn't ride above the keyboard, bottom safe-area padding) and a floating Add button (Material 3 style, sized between baseline and Expressive medium: 68px rounded square with 18px corners, 26px icon, light green #E3EED6 container with a teal icon, small M3 elevation shadow, bottom-right above the bar). Add opens a bottom sheet (Add a recipe / Add a collection); the top-bar account kebab (44px target) opens the account menu as a bottom sheet (username, Profile & settings, Admin Dashboard + "N new", Sign out). `BottomSheet`/`SheetRow` live in `MobileNav.jsx` (portal, z-index 250, slide-up animation, closes on backdrop/Escape/handle, locks body scroll). Logo + account button stay in the sticky top bar; search/sort/filter still scroll away with the page (not sticky). Page content gets bottom padding (`BOTTOM_NAV_CLEARANCE`) so the last cards clear the bar. The top-bar "Add" text button is hidden on phones; desktop dropdowns unchanged. Sheets can be dragged down to close (touch handlers on the sheet; closes past 90px or a quick flick, otherwise snaps back; only when the sheet is scrolled to the top). Phone-only tighter spacing: logo→search gap ≈6px (Nav bottom padding 4 + SearchBar top 2) and search→cards gap ≈19px (SearchBar bottom 3 + content top 16), about 75% less than before. Same code serves the web and the Android WebView app (no app rebuild).

**Sort for My Recipes and Explore (v4.25):** sort button (icon next to the filter button, `SortButton` in `Browse.jsx`) on the My Recipes and Explore tabs. Modes (`utils/sortRecipes.js`): newest, oldest, A–Z, Z–A, random; My Recipes also has "Recently opened" and "Recently edited". My Recipes' choice is saved on the profile (`profiles.my_recipes_sort`, loaded in `App.jsx`, saved by `changeMySort`) so it follows the user across devices. Explore always starts on newest; its choice (and the random seeds) live in `sortSession` for the session only, and the 4 newest recipes keep the "Newest" tag whatever the sort is. Random reshuffles each time it is picked. Favourites tab is unsorted. Collections have no sort. "Recently opened" = the private table `recipe_opens` (user_id, recipe_id, opened_at; owner-only RLS), written by `App.recordOpen` when the owner opens their own recipe (at most once per 5 min per recipe; cached list patched via `patchCachedMyRecipe`; never-opened recipes go after opened ones). "Recently edited" = `recipes.updated_at`, set in `RecipeForm` on edit (retries without it if the column doesn't exist yet). `supabase_migration_sort.sql` adds `updated_at`, the profile column and `recipe_opens`, and drops the earlier-draft `recipes.last_opened_at` (backfills `updated_at = created_at`). The tracking fetch in `supabase.js` doesn't mark the list stale for `my_recipes_sort` / `last_opened_at` writes. `Browse.fetchAll` merges it into each recipe as `last_opened_at`. Strings: `sort.*` in `i18n/locales/sort.js`.

**Card thumbnails (v4.24):** new uploads also write `<name>_640.webp` and `<name>_960.webp` next to the full photo (made in `RecipeForm` via `compressImage`, quality 0.90; `api/presign-upload.js` returns presigned URLs for `thumbSizes` 640/960 only; `uploadToR2(blob, id, thumbBlobs)`; thumbnail failures are non-fatal). No DB change: `utils/thumb.js` derives the names from the stored URL (any `.webp`, `.png` or `.jpg` URL under `mi-sazon/`; thumbnails are always `.webp`). `components/CardImg.jsx` renders cards/collection covers with `srcSet`, and falls back to the full photo if a copy is missing, so old recipes still work. Detail page and editor still use the full photo. Existing photos: run `scripts/backfillThumbnails.mjs` once (dry run by default, `--commit` to write; needs the R2_* env vars). Uploads already send `Cache-Control: public, max-age=31536000, immutable` and file names are unique per upload. Note: the public URL is an `r2.dev` address, which Cloudflare rate-limits and doesn't cache at the edge; a custom domain on the bucket is the recommended next step.

**"Meal type" → "Recipe type" + Sauce (v4.23):** user-facing label renamed (`filter.mealType`, `form.mealType`: en "Recipe type", fr "Type de recette", es "Tipo de receta"). New value `Sauce` added to `MEAL_TYPE_FILTERS` (Browse.jsx) and the RecipeForm options; label `tag.meal.Sauce` (en Sauce, fr Sauce, es Salsa). DB column `meal_type` and stored English values unchanged — no SQL needed, website-only (no Android rebuild).

**Appetizer recipe type (2026-12-15):** new `Appetizer` value in `MEAL_TYPE_FILTERS` (Browse.jsx, also used by the user-page filter) and the RecipeForm options, between Dinner and Dessert; label `tag.meal.Appetizer` (en Appetizer, fr Entrée, es Entrada). DB column and English stored values unchanged — no SQL, web-only. iOS handoff: `_handoffs/HANDOFF_appetizer_recipe_type.md`.

**Native Google sign-in in the Android app (v4.22):** `../sazon-android` now includes `@capgo/capacitor-social-login` (providers: google only, in `capacitor.config.json`); versionCode 4 / 1.1.0. `AuthScreen.nativeGoogleSignIn` → Android Credential Manager → Google ID token → `supabase.auth.signInWithIdToken({provider:'google', token, nonce: rawNonce})` (hashed nonce goes to Google). Button is shown in the app only when `window.Capacitor.Plugins.SocialLogin` exists (older builds keep it hidden). Google Cloud project `my-sazon`: Web client `Mi Sazon web` (ID in `utils/inApp.js` `GOOGLE_WEB_CLIENT_ID`), Android clients `Sazon Android - Play signing` (SHA-1 D1:9C:C9:DB:…:08:81) and `Sazon Android - upload key` (SHA-1 2B:FA:87:AE:…:63:0C), package com.misazon.app. The plugin rejects a `scopes` option unless MainActivity is customised, so none is passed (defaults already include email + profile). Confirmed working on a Play internal-testing install; failures log to the console and show only the clean message. If Supabase rejects the token with a nonce error, either check Supabase Auth → Providers → Google (Authorized Client IDs / "Skip nonce check") or adjust the nonce handling. Changes in Google Cloud can take minutes to hours to apply.

**Admin dashboard links + mobile users list (v4.21):** recipe names in the New recipes list open the recipe in-app (`openRecipeById` in `App.jsx`, normal row-level rules — public recipes work; someone else's private recipe is NOT readable and shows an error toast; private names stay plain text). Users section has a "Users · N" heading; below 640px (`useIsMobile`) the table becomes stacked cards with a sort select + direction button; the table is unchanged on wider screens.

**Admin entry in the account menu (v4.20):** the kebab/account dropdown (`Nav` in `Browse.jsx`) shows "Admin Dashboard" with the "N new" badge between Profile and Sign out, for admins only (`isAdmin`, from `rpc('is_admin')`). The Profile page card is unchanged. `App.jsx` refreshes `adminNewCount` on the home and profile views, at most once a minute (`adminCountAt` ref); opening the dashboard and going back resets it to 0. String: `nav.admin` (en/fr/es).

**Disk IO reductions (v4.19):** Supabase warned about a draining Disk IO budget (dashboard: balance ~84%, CPU 11%, DB 28 MB — healthy, early warning only). Query Performance showed the Explore-dot poll (3,021 calls) and repeated full `recipes.*` list loads as the app's share. Changes: (1) Explore-dot check runs every 5 min (was 1), only while the app is visible, at most once a minute (also on focus/visibility). (2) `src/utils/listCache.js` keeps the Browse lists in memory (2-min TTL); `supabase.js` uses a tracking `fetch` that marks the cache stale on any REST write (recipes/likes/collections/profiles, except Explore-seen and language updates; RPC reads ignored), so returning from a recipe doesn't refetch unless something changed. Columns were NOT trimmed — search needs ingredients and Detail/edit need the full row. (3) `supabase_migration_indexes.sql` (owner/public/copied_from/collections/likes indexes) — run once in the SQL editor. Re-check Database → Reports / Disk IO balance in a week; fallback is a compute add-on upgrade.

**Android status bar fix (v4.18.2):** on Android 15+ the WebView draws edge-to-edge and, because `index.html` has `viewport-fit=cover`, Capacitor's SystemBars plugin passes the insets through to the page (content under the status bar; sticky nav at top:0 hides behind it). An inline script in `index.html` removes `viewport-fit=cover` when the UA contains `; wv)`, so Capacitor pads the WebView natively instead. Browsers keep `viewport-fit=cover`. `sazon-android` theme also sets `windowBackground` to cream `#FFFDEB` (shows behind the bars). No web change needed to deploy beyond `git push`; the Android part only needs a rebuild if `styles.xml` matters (it's cosmetic).

**App-shell extras (v4.18.1):** `src/utils/inApp.js` (`IN_APP_WEBVIEW`, `getNativeShare()`); `PullToRefresh.jsx` (mounted in `main.jsx`, app shell only — pull from the top past 70px → page reload; ignored in modals and horizontal scrollers); `Detail.jsx` `handleCopyLink` tries the native Share plugin (`window.Capacitor.Plugins.Share`, from `@capacitor/share` in `../sazon-android`) before `navigator.share`/clipboard.

**Android WebView shell (v4.18):** new sibling folder `../sazon-android` (Capacitor 8, package `com.misazon.app`, loads https://misazon.app, versionCode 3). Built because Play production access reportedly favours apps whose activity is inside the app (TWA activity is attributed to Chrome — unverified claim from tester-service vendors). Previous TWA (PWABuilder) was built pointing at the old vercel.app address — that was the cause of the URL bar and lost sign-in. WebView blocks Google sign-in, so `AuthScreen` hides the Google button when `IN_APP_WEBVIEW` (Capacitor native or `; wv)` in the user agent). Can switch back to a TWA later (needs assetlinks for the host the app opens; already in `public/.well-known/assetlinks.json`). Keystore/passwords live only on the owner's Mac.

**Google sign-in return fixes (v4.16.1):** (1) `App.jsx` no longer rewrites the URL hash on mount while it still carries sign-in params (`access_token`, `code`, `type=recovery`, `error_description`) — it used to risk wiping them before supabase-js read them. (2) `main.jsx` captures a failed sign-in's `error_description` from the URL into `sessionStorage` (`sazon_auth_error`) and `AuthScreen` shows it in the red error box. Debugging story: a failed return looked like "back on the sign-in page, no error"; the real cause in testing was stale browser state (old saved auth data / other open tabs / service worker) — incognito worked. If it recurs: clear site data for the origin, close other tabs, unregister the service worker.

**Setup (done outside the code):** Google Cloud → Google Auth Platform (consent screen + Web OAuth client, redirect URI = Supabase callback), Supabase → Authentication → Providers → Google (Client ID/secret). Supabase → Authentication → **URL Configuration** must list the Site URL and Redirect URLs (`https://misazon.app`, the Vercel address, `http://localhost:5173`), otherwise Google sign-in returns to the wrong place.

**Notes / open items:**
- Same email already registered with a password: Supabase links the Google identity to the existing account (Google emails are verified) — worth confirming under Authentication → Settings.
- Google may show "requires verification" in the Verification Center (brand/domain verification). Sign-in works for everyone with basic scopes (`openid email profile`) either way; verification only affects how the consent screen looks.
- Play Store: embedded WebViews can't do Google sign-in (`disallowed_useragent`); a Trusted Web Activity (Chrome) works.

### v4.30 — Teal strip under the system nav bar in mobile browsers
- Bottom safe-area strip (`body::after`), `#root` padding and bottom sheets now use `var(--sazon-bottom-inset, env(safe-area-inset-bottom, 0px))`: app uses the injected inset, browsers fall back to the browser's own inset.
- Only has an effect where Chrome Android draws the page edge-to-edge (index.html declares `viewport-fit=cover`). Where Chrome keeps its own coloured bar, the website cannot change it.

### v4.31 — Android App Links for shared recipe links (web side LIVE; app side needs the next app build)
- `public/.well-known/assetlinks.json` already lists `com.misazon.app` + cert fingerprints.
- `sazon-android` AndroidManifest: new verified intent filter for `https://misazon.app/recipe/*` (takes effect in the next app build; no build was made for it yet).
- `src/main.jsx`: if `window.Capacitor.Plugins.App` exists, `getLaunchUrl()` / `appUrlOpen` → `location.replace(path)` for `/recipe/...` links. No-op in browsers.
- After install, Android may need a minute to verify; users can check Settings → Apps → Mi Sazón → Open by default.

### v4.32 — Starter (sample) recipes (shipped ✓, SQL run 2026-11-04)
- `supabase_migration_starter_recipes.sql`: private `starter_recipes` table lists the templates; `give_starter_recipes(uid)` copies them (private, `copied_from` set, `starter_by` = original author username, `created_at` = original's); trigger on `profiles` insert gives them to new accounts; one-time backfill for existing accounts.
- `recipes.starter_by` (text): Detail shows "by @starter_by · Added on <date>" and hides the "edited by you" notice and the "Added to my recipes" line. Excluded when copying a recipe.
- Starters = Juan's own two recipes: "Broiled salmon with Mayonnaise (Sample)" `e4ca0f39-c3bd-40e7-9bb1-cafcb0d4968e` and "Chimichurri Sauce (Sample)" `c16802c8-742b-420a-899b-bc62a362d145` (account `2a07c2a9-…`). To add/remove a starter: insert/delete a row in `starter_recipes`, then run `select give_starter_recipes(id) from profiles` for existing users (nobody gets a duplicate; deleted copies are re-added if you re-run it).
- Result of the run: 46 accounts got the salmon; 44 got the chimichurri; 2 accounts already had an older Explore copy named "Chimichurri" and were skipped (no duplicate, no `starter_by`).
- Copies are private (`is_public false`), keep the original's `created_at` (so they sort below the user's own recipes), and share the original's R2 photo URL (the app never deletes R2 files on recipe delete, so this is safe).
- Samples are English only.

### Browser bottom bar decision (2026-11-04)
The cream system navigation bar in Android Chrome (non-edge-to-edge) can't be coloured by the website. Decided to leave it. Optional idea if revisited: PWA install with manifest `theme_color`.

### v4.33 — Edit a collection from its own page
- An "Edit" outlined pill (same style as the recipe page) in the top bar of `CollectionDetail`, right side, opens the same edit dialog as the Collections tab (name, notes/description, cover photo). Changes show immediately and are saved to `collections`; `App.jsx` keeps `selectedCollection` in sync via `onUpdated`.
- `CollectionEditModal` moved out of `Browse.jsx` into `src/components/CollectionEditModal.jsx` (shared by both places). No SQL needed. (Fix 2026-11-06: the move had dropped the `CardImg` import, which crashed the dialog as soon as the cover picker rendered. After moving code between files, run eslint with `no-undef` to catch missing imports — `vite build` does not.)

### v4.34 — Reports show what was done about them
- `supabase_migration_report_resolution.sql` (run once): `reports.resolution` ('made_private' | 'deleted' | 'dismissed' | null); `admin_reports()` now also returns `resolution` + `resolved_at`; take-down and dismiss/reopen record it; old rows are backfilled.
- `AdminReports.jsx`: every report shows a status badge (Unactioned / Actioned / Dismissed) and an outcome line, e.g. "Recipe made private · Nov 6, 2026". The "Open" tab is now labelled "Unactioned". Works before the SQL is run (falls back to generic text).

### v4.35 — Phones: search / filter / sort start hidden (iOS-style)
- `Browse.jsx` (phones only, web + Android app): on arrival (first load, tab change, back from a recipe) the page scrolls down by the search block's height so it starts hidden under the sticky logo bar; scroll up or pull down at the top to reveal it. A half-visible bar snaps open/shut when scrolling settles (140ms after the last scroll/touch event). It stays open while there is search text or any filter/panel is on.
- The page (phones) gets `min-height: 100vh + search-block height` so even short lists (few collections, empty tabs) can scroll far enough to hide the bar fully (fix after the Collections tab showed it half-hidden).
- Needs a real-phone check: tab switching, back from a recipe, and the Android pull-to-refresh (it only triggers once the bar is fully revealed and you're at scroll 0).

### v4.36 — Search works in the Collections tab
- `Browse.jsx`: the collections query now also loads each member recipe's name + ingredient names into `collection.search_text` (lowercased, cached with the list). Typing in the search bar shows collections whose name, notes, or any recipe inside (name or ingredient) matches; "No matches" card when none do. Dietary / type / time filters still don't apply to collections (not requested).

### v4.37 — Profile icon replaces the three-dot account menu
- `Browse.jsx` Nav (all viewports, all four tabs): the kebab + account menu/bottom sheet is gone. A small head-and-shoulders icon inside a 42px glass round button (same style as search filter / sort: translucent white gradient, blur, soft shadow; `GLASS` const in Browse.jsx) opens Profile & settings directly (sign out lives there). Admin accounts only get a shield-with-tick icon beside it that opens the Admin Dashboard, with a small count badge when there are new items. `Browse`/`Nav` no longer take `onSignOut`/`username` (App still passes them; ignored).

### v4.38 — Glass pills for the other outlined buttons
- `GLASS` moved to `src/utils/glass.js`. Used by the nav round buttons (profile, admin, filter, sort) and now also the outlined pills: Edit (recipe page + collection page), Add (desktop nav), "Add to my recipes" and "Sign in to save" (recipe page). Form Cancel/Save in `RecipeForm` were left as they are.

### v4.44 — Spotlight tours (no SQL)
- One-time guided highlights. First one: `photo-expand` — on a recipe page (phones/tablets, photo actually cropped) the photo is lit, the rest dimmed, with "Tap the photo to see all of it" + Got it.
- Shown once per device, ever: closing it any way (Got it, tap outside, Esc, or tapping the photo) counts as seen. State is localStorage `sazon:tour:<id>` (+ in-memory fallback) in `src/utils/tours.js` — works for signed-out visitors too.
- Files: `src/components/Spotlight.jsx` (reusable: hole you can tap through + card), `src/utils/tours.js` (TOURS list, tourSeen/markTourSeen/resetTour), `src/i18n/locales/tours.js` (en/fr/es), wired in `Detail.jsx`; admin tester `AdminTours.jsx` (Admin Dashboard → "Spotlight tours" → Reset on this device).
- Add a tour: add to TOURS, add `tour.<id>.title/body` strings, render `<Spotlight>` where the target lives.
- iOS (native, separate repo) not done.

### v4.43 — "What's new" announcements (SQL to run)
- **Run `supabase_migration_announcements.sql` once** (table `announcement_views`: user_id, announcement_id, views, dismissed, first_shown_at, last_shown_at; RLS own rows). Until it is run, nothing is shown (the component fails silently).
- Announcements are a list in `src/announcements.js` (id, releasedAt, audience `existing`|`all`, icon). Text lives in `src/i18n/locales/announcements.js` as `ann.<id>.title` / `.body` (en/fr/es). To announce a feature: add both, deploy.
- Rules (`components/WhatsNew.jsx`): shown at most `MAX_VIEWS` (2) times, once per visit (a visit = app open, or back after 30 min away; enforced with `last_shown_at`, so it holds across devices and refreshes); "Got it" ends it for good; closing otherwise just closes. `existing` = account created before `releasedAt`. Only announcements from the last `RECENT_DAYS` (60). Several eligible → one sheet.
- Phone = bottom sheet (`BottomSheet`), larger screens = centred dialog. Mounted in `App.jsx` only on the recipe list once the username is known.
- First announcement: `explore-without-account` (friends can browse without an account). Planned next: spotlight tour (tap the recipe photo to see all of it); first-time-user tips.
- iOS is native SwiftUI (not covered by this web code): it would need its own version, optionally using the same table.
- **Admin tester** (`components/AdminAnnouncements.jsx`, in the Admin Dashboard under Reports): lists every announcement with **Preview** (shows the real sheet, saves nothing) and **Reset my history** (deletes your own `announcement_views` row so it appears by itself when you go back to your recipes; needs the delete policy in the updated SQL file — re-run it, it is idempotent). Shows your own status (shown N of 2, Got it tapped). `utils/whatsNewState.js` holds the shared "last checked" time.

### v4.42 — Sample collection for every account (SQL to run)
- `supabase_migration_starter_collection.sql` (run once in the Supabase SQL editor, after the starter-recipes migration): adds `collections.is_starter`; `give_starter_collection(uid)` creates a private "Sample collection" containing the user's own copies of the starter recipes (skipped if they have none, never duplicated); `starter_recipes_on_profile()` now calls it right after `give_starter_recipes`, so new accounts get it automatically; one-time backfill for existing accounts at the bottom. No app code change needed.

### v4.39 — Starter recipes appear on a new account's first load
- Cause: the profile row (which triggers the starter-recipe copy) is created by `App.jsx` right after sign-in, but Browse had already loaded its lists empty. Fix: `App.jsx` bumps `listRefreshKey` after a successful profile insert and passes it to Browse as `refreshKey`; Browse reloads once when it changes. (Google sign-in doesn't need it: Browse isn't mounted until the username is chosen.)

### Email setup (2026-11-06, done in dashboards, no code)
- **Sending** (Supabase auth emails): Resend free plan (3,000/month, 100/day), domain `misazon.app` verified via Vercel DNS auto-configure (records on `send`, `rsend`, `resend._domainkey`, plus `_dmarc` TXT `v=DMARC1; p=none;`). Supabase → Authentication → Emails → SMTP: sender `noreply@misazon.app` / "Mi Sazón", host `smtp.resend.com`, port 465, user `resend`, password = Resend API key (never in the repo). Email confirmation is ON again.
- **Templates** (Supabase → Authentication → Emails → Templates): Confirm sign up, Reset password, Change email — trilingual EN/FR/ES, branded, with a "check your spam folder" note. Links still point to the Supabase domain (option for later: link to misazon.app and verify the token in-app).
- **Receiving**: ImprovMX free plan, alias `support@misazon.app` → Gmail (root MX `mx1/mx2.improvmx.com` + SPF TXT in Vercel DNS). Forward-only; to reply as support@, set up Gmail "Send mail as" with Resend SMTP and a second API key.
- Don't enable "Receiving" in Resend (it would add root MX records that clash with ImprovMX). Only one SPF TXT record may exist on the root.

### v4.40 — Support address in the app
- Privacy Policy and Terms pages now use `support@misazon.app` (`CONTACT_EMAIL` in `LegalPage.jsx`; was a personal Gmail).
- Profile page: new "Help & support" card (en/fr/es) with a mailto button to `support@misazon.app`, in the glass style.
- Still to do outside the code: use `support@misazon.app` as the contact email in the Google Play listing and App Store listing.

### v4.41 — iOS-style bottom nav icons
- `MobileNav.jsx` ICONS: My recipes = thin-outline open book (new); Collections = 2×2 grid of rounded squares (was a folder). Liked (heart) and Explore (compass) unchanged — a globe was tried and dropped. Not done: filled icons for the active tab (the iOS screenshot has a filled book when active).

---

## Where things stand (2026-11-04) — read this first next session

**Shipped and live (v4.17 → v4.41), newest entries are at the top of the v4.x notes above:** Explore as one masonry grid with the Newest tag · Disk IO reductions · Android Capacitor WebView shell (`../sazon-android`, com.misazon.app) with native Google sign-in, pull-to-refresh, native share sheet and teal status/nav bars · Admin Dashboard entry in the account menu · Recipe type (was "Meal type") + Sauce · card thumbnails 640/960 (+ backfill script, already run for all R2 photos) · sort for My Recipes (saved on the profile) and Explore · phone-only bottom navigation with floating Add and bottom sheets · short share links (`/recipe/name-xxxx`) + crawler-only link previews (`api/recipe-preview.js`) · skeleton loaders · translucent teal bottom nav · Android edge-to-edge bottom (code done, needs app build) · starter/sample recipes in every account (v4.32) · App Links web side (v4.31).

**All SQL migrations are run** (including sort, short codes and `supabase_migration_starter_recipes.sql`). New columns/tables: `recipes.updated_at`, `recipes.short_code` (unique, trigger-assigned), `profiles.my_recipes_sort`, private table `recipe_opens`, `recipes.starter_by`, private table `starter_recipes`.

**Android app:** latest build uploaded = versionCode 5 / versionName 1.2 (internal testing); closed-testing v4 was in Google review. Website changes reach the app on deploy with NO rebuild. A rebuild is only needed for native changes (plugins, icons/splash, manifest, permissions, version). **Pending for the next app build (versionCode 6 / 1.3 already set in build.gradle):** edge-to-edge bottom (MainActivity + capacitor.config SystemBars) and the App Links intent filter in AndroidManifest (v4.31). Before building: commit the `sazon-android` changes, `npx cap sync android`, then test gesture + 3-button nav, status bar unchanged, sheets, keyboard, and opening a shared link from WhatsApp. The next upload needs versionCode ≥ 6. Package id com.misazon.app; Play App Signing + upload-key SHA-1s are in the v4.22 entry. `../sazon-android` is not a git repo yet (offered, not requested) and lives in iCloud-synced Documents, which creates " 2" duplicate files; if Gradle complains about "' ' is not a valid file-based resource name", move those duplicates out.

**Working conventions with this user:** commit via Claude, the user pushes (`rm -f .git/HEAD.lock` first when a stale lock remains; Claude's sandbox can't delete in the repo so it moves locks aside as `.git/stale-*`); add a version entry here after each change; keep explanations plain and short; run `vite build` + eslint before committing (known pre-existing lint errors: setState-in-effect in App.jsx ×2, `fetchAll` used before declaration and unused `idx` in Browse.jsx, unused destructured vars in Detail.jsx); Vercel sometimes needs an empty commit to trigger a deploy.

**Decisions already made (don't re-ask):** native Google sign-in done, no email one-time-code; Explore sort always starts on newest and keeps the Newest tag on the 4 newest whatever the sort; My Recipes sort is per-account; no sections/grouping (the filters cover it); collections have no sort; "Recently opened" lives in a private table; phone navigation only below 768px; FAB = light green container with teal icon, 68px, M3 shape; bottom bar = teal with 60%-opacity active pill; custom image domain NOT possible right now (misazon.app's DNS is not on Cloudflare; moving DNS was judged too risky) so photos stay on the r2.dev address — thumbnails fix most of the speed.

**Backlog / ideas not done (rough priority):**
1. Keep screen awake while a recipe is open (Wake Lock API) — small, high value.
2. ~~Open shared links inside the installed app~~ — done in code (v4.31); takes effect with the next app build.
3. Cooking mode (big step-by-step view, tick-off ingredients, timers).
4. Shopping list from ingredients; offline access to opened/favourite recipes (offline.html is the only offline page today).
5. Import a recipe from a URL / Android share target.
6. Light haptics; dark theme for the page itself; tablet/landscape layout (≥768px gets the desktop layout).
7. Error reporting (e.g. Sentry); Play Store account-deletion web page; Cloudflare R2 photo deletion when an account is deleted.
8. iOS app later (roughly 2–4 weeks; needs Apple developer account); keep native bits in `../sazon-android`-style shell.
9. Supabase Disk IO: re-check the dashboard about a week after the v4.19 changes; pagination of Explore only becomes worthwhile at ~1,000+ public recipes (search/filters are client-side today).
10. Link-preview polish: recipes without a description show "A recipe on Mi Sazón."; iMessage previews untested.

---

## How to work with Claude (Cowork)

1. **Give Claude folder access** — in Cowork, share your `~/Developer/misazon` folder at the start of each session
2. **Point Claude to this file** — say "check CLAUDE.md" and Claude reads it to get full context instantly
3. **Update this file after each session** — add completed features to version history, note new decisions or known issues
4. **For UI changes** — paste the component name and describe what you want. Claude can read and edit the actual `.jsx` files directly
5. **For DB changes** — Claude can write the Supabase SQL migration for you to run in the Supabase SQL editor
6. **For design reference** — see `docs/design/STYLEGUIDE_v2.md` for the complete visual system
7. **For marketing work** — see `marketing.md` (positioning, voice, channels, calendar, metrics)
8. **To find any other doc** — see `docs/README.md`

## v4.45 — Dark theme (follows the system setting)
- All colours are CSS variables in `src/index.css`; the dark values live in the `@media (prefers-color-scheme: dark)` block right after `:root` and mirror the iOS `Theme.swift` (page #151A1C, cards #1F2527, pale-teal primary #CFE7EE with dark `--on-primary`).
- Never hard-code a hex colour for a surface or text — use a token. Fixed colours: `--fixed-teal` (collection tile, sign-in hero) and white-on-photo overlays.
- `--text-on-dark` / `--on-primary*` are only for text on a `--green-primary` fill (it flips to dark text in dark mode).
- Profile → Appearance (Light / Dark / Auto) sets `data-theme` on `<html>` via `src/utils/theme.js`; saved in localStorage `sazon:theme` on this device only (not on the account) and applied by an inline script in `index.html` before first paint. Auto = no attribute, the media query decides. The dark palette is therefore defined twice in index.css (media query + `[data-theme="dark"]`) — change both.

## v4.46 — Phone tab bar matches iOS
- `MobileNav.jsx` BottomNav is now a floating glass pill (inset 14px, 10px above the bottom/system bar) with an inner rounded highlight on the selected tab; colours are the `--nav-*` tokens in index.css (light + both dark blocks).
- Icons mirror the iOS SF Symbols (book, heart, square.grid.2x2; Explore keeps the original compass): outline when idle, filled when selected. They are hand-drawn SVGs, not the Apple glyphs.

## v4.47 — Platform tracking, admin dashboard, refresh, desktop recipe header (2026-11-22)
- `profiles.platforms text[]` filled by RPC `record_platform('web'|'android')` (App.jsx, after sign-in; the Supabase builder is lazy, so it needs `.then()`). iOS users are tagged by DB triggers reading the `supabase-swift` request header until the iOS app calls the RPC (see Project doc `claude/HANDOFF_ios_platform_tracking.md`). SQL: `supabase_migration_platforms.sql`.
- Admin dashboard: two-column layout (stats tiles + New recipes + Newest 15 users in 2/3; Reports + accordions for Announcements/Tours in 1/3). Full user list is its own page (`adminPage` history state, `#admin-users`). `AdminAccordion.jsx` is shared.
- Refresh keeps the screen: module-level `RESTORED` in App.jsx reads `history.state` (detail/edit/collection/add/profile/admin).
- Tab bar: 61px tall, 95% width, glass rim tokens `--nav-rim-*`, black icons in light mode. Labels are on.
- Recipe page (desktop, lg): info 1/3, photos 2/3 in a 2:3 strip with a subtle well, 8px margin/gutters, cut-off photos run to the edge, arrows + per-photo Use as cover, soft edge shadow.
- Recipe cards: names clamp at 3 lines; `useTitleOverlay` makes the photo-card gradient taller when a name needs 3 lines.
- Import-from-link was built and removed (sites return 403 to server fetches). `recipes.source_url` column is unused and can be dropped.

## v4.48 — Photo optimizer (weekly cron) + 1280px copies (2026-11-24)
- Photos uploaded from the iPhone app have no small copies. `api/optimize-photos.js` creates `_640/_960/_1280.webp` (q90, originals untouched) for any original in R2 missing one. GET from Vercel cron (`vercel.json`, Sundays 09:00 UTC, `CRON_SECRET` bearer) or POST from the admin card (session token, checked with `is_admin()`). Up to 40 photos / 45 s per run; the rest show as "still waiting".
- Every run logs a row in `photo_optimization_runs` (`supabase_migration_photo_runs.sql`, admin-read only). Admin dashboard → "Photo optimizer" accordion (`AdminPhotoOptimizer.jsx`): status dot (amber if no run for 8+ days or failures), Run now, last 8 runs.
- New third size 1280: `thumb.js` srcset, `RecipeForm` upload, `presign-upload` allow-list, `backfillThumbnails.mjs` all updated. `sharp` moved to `dependencies` (server needs it).
- Vercel env needed: `SUPABASE_SERVICE_ROLE_KEY` (server only), `CRON_SECRET`; existing R2_* and VITE_SUPABASE_* are reused.

## v4.49 — Signed-out samples (2026-11-24)
- `supabase_migration_sample_recipes.sql` (run): `public.sample_recipes()`, SECURITY DEFINER, returns only the `starter_recipes` originals, executable by `anon` and `authenticated`.
- `Browse.jsx`: signed-out My Recipes shows the two samples as normal `MyRecipeCard`s; signed-out Collections shows one read-only `CollectionCard` (`readOnly` hides the menu) that opens the two recipes inside the tab; the invitation card (`SignedOutPitch asCard`) is a recipe-style card in the same grid (also on Liked). All guest grids use `MasonryGrid` (left to right). Heart on a sample calls `onRequireAccount`. Explore unchanged (both originals are public). en/fr/es strings `guest.samples.*` in `i18n/locales/browse.js`.
- iOS still has to add this (`claude/HANDOFF_signed_out_samples.md` in the Project).

## v4.50 — Android App Links fixed (2026-11-24)
- Symptom: a recipe link shared from the app opened in Chrome, not the app. Cause: the Play build **1.3 (versionCode 6) had no link handler** in its manifest (the intent filter was added after it was built). Fixed by **1.4 / versionCode 7** (same manifest filter: `https://misazon.app/recipe/` with `autoVerify`). Verified working from WhatsApp and Messages.
- `public/.well-known/assetlinks.json`, entry `com.misazon.app`: fingerprints `0A:98:FF…`, `4C:8E:1F…` and the Play-installed signing cert `60:5A:97:82:FC:B5:D2:BE:4A:C2:41:20:79:CB:B2:B1:77:91:CD:74:99:4B:4F:BC:6E:D3:BA:CD:3A:19:2E:93`. Do not add fingerprints copied from a dumpsys block without checking the package name above them (two Chrome WebAPK keys, `E8:9F:3E…` and `F9:A8:F7…`, were added by mistake and removed again).
- How to check a phone (USB debugging on, `adb` is in `~/Library/Android/sdk/platform-tools`): `adb shell dumpsys package domain-preferred-apps | grep -i -A4 "com.misazon.app:"` should show `misazon.app: verified` (1024 = not verified). `adb shell dumpsys package com.misazon.app | grep -i -B2 -A6 "android.intent.action.VIEW"` must list `misazon.app` and the `/recipe/` prefix (if only `MAIN` is listed, the installed build lacks the handler). Force a re-check: `adb shell pm verify-app-links --re-verify com.misazon.app`. Test without WhatsApp: `adb shell am start -a android.intent.action.VIEW -d "https://misazon.app/recipe/test"`.
- Building the Android bundle (`sazon-android`, in iCloud Documents): if Gradle fails with "defined multiple times", delete the iCloud " 2" duplicates by removing the build folders: `rm -rf android/app/build android/build android/capacitor-cordova-android-plugins/build node_modules/@capacitor/*/android/build node_modules/@capgo/*/android/build`, then `npx cap sync android`, Android Studio ▸ Build ▸ Clean Project, then Generate Signed App Bundle. Raise versionCode for every upload (currently 7 / 1.4).

## v4.51 — Admin Users table: Last visit (2026-11-24)
- `supabase_migration_last_visit.sql` (run): `admin_user_stats()` also returns `last_visit` = greatest of `auth.users.last_sign_in_at` and the newest `auth.sessions.updated_at` (moves about hourly while the app is open, so people who stay signed in still show when they last used it; signed-out users fall back to their sign-in time).
- `AdminDashboard.jsx`: new sortable "Last visit" column after "Signed up" (desktop table, and on the mobile cards as "Last visit …").

### Smart paste (ingredients + instructions)
- Ingredients: `PasteIngredientsModal` → `api/parse-ingredients.js` (Claude Haiku) with `utils/parseIngredients.js` as the fallback.
- Instructions: `PasteStepsModal` (link in the Steps card of `RecipeForm`) → `api/parse-steps.js` with `utils/parseSteps.js` as the fallback. Aims for few steps (3–8 typical, never one per sentence); each line becomes one numbered step.
- Both share one consent (`utils/aiPaste.js`, per device) and one daily allowance (15 AI pastes/user/day, `use_ai_quota`). Any AI failure falls back to the simple splitter.

### v4.45 — User pages: `/u/<username>` (staged, 2026-12-13; SQL to run)
Spec: `_handoffs/HANDOFF_user_pages.md`. **DB:** `supabase_migration_user_pages.sql` (table `user_pages`, RPC `get_user_page`, `admin_hide_user_page`, `reports.target_type`, `admin_reports` returns `target_type`).
- `UserPage.jsx` — public page (avatar or Deep Teal monogram, optional display name / bio / location / link, public recipes with Explore's search, filters, sort via `MasonryGrid` + `PublicRecipeCard`). States: public, 0 recipes, private (visitor), private (owner, cream banner + Make public), blocked (+ Unblock), not found, couldn't load, signed out. Non-owner ••• menu: Report profile (`reports` row, `target_type: 'profile'`, `recipe_id: null`) and Block (`blocked_users`).
- `EditUserPageModal.jsx` — owner editor; **never auto-fills** optional fields from sign-in data; validate-on-save with inline `#B3261E` errors; avatar cropped to 512×512 WebP (`utils/cropAvatar.js`) and uploaded with `uploadToR2(blob, 'avatar_<userId>')`.
- `AuthorText.jsx` makes `@username` inside any translated sentence a button (`card.by`, `detail.by`, `detail.originalEdited`); on cards it stops propagation.
- Routing: `App.jsx` view `'user'`, `userPageName`, history state `{ view: 'user', username }`, URL `/u/<username>` (Vercel's SPA rewrite already serves it). Share link is always `https://misazon.app/u/<username>`.
