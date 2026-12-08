# Mohammad Furqan: portfolio site

A light, modern director's portfolio with a 3D hero, a private admin panel, and no build step.

- **Public site:** `index.html`: films, scripts (previews only), frames, about, contact.
- **Admin panel:** `admin.html`: sign in, then add, edit, reorder, hide, publish or delete anything. Upload images from your phone.
- **Hosting:** GitHub Pages (static files). Your content and your login live in **Supabase** (free), so you never edit code or push to GitHub again after setup.

## One-time setup (about 15 minutes)

### 1. Create the Supabase project
1. Sign up at [supabase.com](https://supabase.com) and click **New project**. Pick any name, a strong database password, and a region near you.
2. Wait a minute while it is created.

### 2. Create your admin login
1. In Supabase go to **Authentication → Users → Add user → Create new user**.
2. Enter your email and a long, unique password. Tick **Auto Confirm User**.
   This email and password is the ID and password you will use at `/admin.html`.

### 3. Lock the database to your account only
1. Open `supabase/setup.sql` and replace `owner@example.com` (near the top) with **your exact admin email**.
2. In Supabase open **SQL Editor → New query**, paste the whole file, and click **Run**.

This creates the tables and the rules. Visitors can read only what you have published. Only your account can add, change or delete anything, including image uploads.

### 4. Turn off public sign-ups
In **Authentication → Sign In / Providers** (the exact label can differ slightly by dashboard version), switch **off** "Allow new users to sign up". Now nobody else can create an account.

### 5. Connect the site
1. In Supabase open **Project Settings → API**.
2. Copy the **Project URL** and the **anon / publishable key**.
3. Paste both into `js/config.js`. Add your contact email there too if you like.

The anon key is meant to be public. It is safe because of the rules from step 3. **Never** paste the `service_role` key anywhere in this project.

### 6. Put it on GitHub Pages
1. Create a GitHub repository and upload everything in this folder (including the hidden `.nojekyll` file).
2. In the repo go to **Settings → Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a minute your site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.
4. Your admin panel is at `…/admin.html`.

Optionally, in Supabase **Authentication → URL Configuration**, set the Site URL to your GitHub Pages address.

## Day to day

Open `admin.html`, sign in, and use the tabs:

| Tab | What you can do |
|---|---|
| **Films** | Title, year, role, logline, description, YouTube or Vimeo link, poster, stills, festivals. |
| **Scripts** | Title, genre, status, logline and a short excerpt. Visitors get a "Request the full script" button that opens an email to you, so full scripts never go online. |
| **Frames** | Upload a shot, add a caption and location. |
| **Site text** | Home tagline, director's statement, influences, portrait, contact email, availability, social links. |

- **Publish / Draft:** every item has a switch. Drafts are invisible to visitors.
- **Order:** use the ↑ ↓ buttons. The top of the list shows first on the site.
- **New items** go to the top and are saved as drafts unless you press **Publish**.
- Big phone photos are automatically resized before upload.

## Security notes

- Your password is handled by Supabase Auth and is never stored in this code.
- The admin page is public code, but it can't do anything without a signed-in owner session. The protection is the database rules, not a hidden URL.
- The admin signs you out after 30 minutes of inactivity, and the login form pauses for a minute after 5 wrong attempts. Supabase also rate-limits sign-ins on its side.
- Use a long, unique password and a password manager. For extra safety you can enable multi-factor authentication for your account later.
- The admin URL is not linked from the public site and is marked `noindex`.

## Good to know

- **Free-tier pausing:** Supabase pauses free projects after about a week with no activity. Visits to your site count as activity, but if the site goes quiet for a long stretch, open the Supabase dashboard and press **Restore**.
- **Before you connect Supabase,** the public site shows sample placeholder content so you can see the design.
- **Fonts, 3D and animation** load from public CDNs (Google Fonts, jsDelivr, cdnjs), so no install is needed. The 3D hero switches itself off on weak devices and respects the "reduce motion" setting.
- **Deleting** an item removes its entry. Uploaded image files stay in storage (they take little space) and can be cleared from Supabase **Storage → media**.

## Files

```
index.html          public site
admin.html          private admin panel
css/style.css       public styling
css/admin.css       admin styling
js/config.js        your Supabase URL and key
js/common.js        shared helpers
js/site.js          renders content on the public site
js/hero3d.js        3D film reel and floating stills (Three.js)
js/admin.js         admin logic
supabase/setup.sql  database tables, security rules and storage
```

---

## Virtual Photography (new section)

A separate full-screen page (`virtual-photography.html`) with a Pinterest-style endless feed of your in-game screenshots. Dark by default with a light toggle, silent, view-only. Shot details show the **game name only**.

### One-time setup
1. In Supabase, open **SQL Editor** and run `supabase/virtual_photography.sql` (run `setup.sql` first if you haven't; both are safe to re-run).
2. Upload the new/changed files to GitHub, keeping the folder structure. **Do not replace `js/config.js`.**
3. Hard-refresh the site (Ctrl+Shift+R).

### Managing it from the admin panel
Admin -> **Virtual Photography** tab, with four sub-tabs:
- **Games**: add a game, its platforms (e.g. `PS5, PS4`), a cover and a banner image. Reorder with the arrows; hide with the switch.
- **Shots**: **+ Upload screenshots** to pick a game and add many images at once. Filter by game, hide/show, reorder, or edit a shot to mark it **Featured** (it becomes the hero on the page; only one at a time).
- **Collections**: name a collection and tap shots in the picker (the numbers show their order).
- **Home & text**: hero line, optional hero image, and the title/text of the teaser card on the main site.

### Notes
- Images are resized in the browser to at most 2560 px (JPEG) before upload. Supabase free storage is 1 GB, which holds a lot of screenshots at this size.
- Deleting a game also deletes its shots (the admin warns you first).
- If the Virtual Photography tables don't exist yet, the teaser and nav link on the main site hide themselves automatically.
