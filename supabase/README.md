# Supabase backend

Two parts, both in one Supabase project (region Zurich, `eu-central-2`):

* `migrations/20261018000000_founding_waitlist.sql` and `functions/founding`: the Founding Member waitlist (double
  opt-in emails through Resend, secret `RESEND_API_KEY`).
* `migrations/20261021010000_founding_reserve.sql`: since 21 October a spot is reserved by a signed-in account
  (founding page and Account tab), confirmed at once because the sign-in code already verified the email. The
  `founding` function still answers confirm and unsubscribe links from emails sent before.
* `migrations/20261018010000_accounts.sql` and `web/account.js`: accounts. Profiles and everything from My atlas
  (saved places, tastings, notes, recent, compare) in `atlas_items`, each user limited to their own rows by row level
  security.
* `migrations/20261117000000_passport.sql` and `web/passport.js`: the Wine Passport. A member can turn on a public page
  (`/u/<handle>`, redirected to `/?u=<handle>`) and share single tasting notes. Notes stay in `atlas_items`; the public
  reads `passport()` and `place_tastings()`, which apply the public switches and moderation. Reports go to `reports`
  through `report_content()`; the admin page lists them (`admin_reports()`) and can hide a note or block a member
  (`admin_moderate()`). The place a note was tasted at is a venue name and a town from `web/data/cities.json`, never a
  precise position.
* `migrations/20261128000000_forum.sql` and `web/forum.js`: the forum. Discussions hang on a place, on a room (study,
  grapes, vintages, trade) or on neither; members reply (one level) and upvote. The tables are closed to the browser:
  the public reads `forum_feed()` and `forum_thread()`, members write through `forum_post()`, `forum_reply()`,
  `forum_vote()` and `forum_delete()`. Writing needs a handle; young accounts write less and without links. Reports
  and moderation are the Passport ones (`report_content()` with kind `thread` or `comment`, `admin_moderate()` with
  the item `thread:<id>` or `comment:<id>`; a blocked member can no longer post). The atlas writes under four desks
  (`forum_desk_post()`, `forum_desk_reply()`, admin only): a desk post has no author and shows an "Atlas team" badge.
  Addresses: `/forum` (and the older `/community`) and `/t/<id>` redirect to `/?c=…` and `/?t=<id>`.
* `migrations/20261216161211_public_notes.sql` and `web/notes.js`: the public page
  of tasting notes (`/notes`, redirected to `/?n=all`; one wine is `/?n=<LWIN number>`). `public_notes()` returns the
  notes members published, with a search, a country filter and paging, under the same rules as the Passport and the
  place pages. At most three notes of one member come before the next member's turn.
* `migrations/20261102000000_last_seen.sql`: Last seen and active accounts on the admin page. The map and the admin
  page call `touch_seen()` while they are open and visible; `account_activity` keeps the latest time per account.
  The sign-in date alone says little, because a session stays open for weeks.
* `migrations/20261129000000_admin_posts_opens.sql`: the admin page lists what members made public (`admin_posts()`:
  discussions, replies and shared tasting notes; nothing private, nothing a member deleted) and shows per account how
  many times and on how many days the atlas was opened. `account_activity` keeps the two totals next to the latest
  time, counted by `touch_seen()` since 29 November 2026 (a visit after 30 minutes away is a new open). No history
  of visits is stored; the privacy page says so.

* `migrations/20261203000000_question_reports.sql` (not applied yet on 3 December 2026): reports on study questions.
  A signed-in member reports a question from the quiz card (`report_question()`); the admin page lists the open
  reports per question (`admin_question_reports()`) and marks them fixed or dismissed
  (`admin_question_report_set()`). The table is closed to the browser.

* `migrations/20261203100000_study_preview.sql` (not applied yet on 3 December 2026): the study dashboard in
  private preview. `study_testers` holds the emails the atlas team invited (admin page, "Study dashboard preview");
  `study_preview()` tells the browser after sign-in whether the account may open the dashboard and how many answers
  it has not read. `study_messages` holds the feedback conversations between each tester and the team
  (`study_feedback_thread()`, `study_feedback_send()`, and on the admin page `admin_study_threads()`,
  `admin_study_thread()`, `admin_study_reply()`). Both tables are closed to the browser. Until it is applied,
  `web/account.js` falls back to `is_admin()`, so only the team sees the dashboard.

* `migrations/20261207000000_purposes.sql`: why a member is here. `profiles.purposes` holds one or more of `study`,
  `work`, `passion`; `profiles.work_role` the role of a member who works in wine; `purposes_at` when the question was
  answered or put aside. Asked in the first step of onboarding, once on Today to members who joined before
  (`OWA_ACCOUNT.why()`), and editable in the profile. Private: the Passport keeps showing `level`, which the page
  derives from the answers. Today puts tastings, notes and compare before Study for a member who is here for work and
  not for an exam. The admin page reads the totals from `admin_purposes()`.

* `migrations/20261216132726_classroom.sql` (applied on 16 December 2026) and `web/classroom.js`: the Classroom.
  A teacher (the atlas team, or an email in `classroom_teachers`) makes classes; students join with a code or the link
  `/?class=<code>`; work holds its questions, so every student answers the same ones; a course is work used in several
  classes, each with its own days (`class_dates`); `class_results` keeps what a student answered. Teachers write their
  own questions (`class_questions`), for their classes only. Every table is closed to the browser; the page calls the
  `classroom_*` functions, which check who is asking. A teacher sees the name a student chose for the class, when the
  student was last there and the answers to the work, nothing else; leaving a class deletes the student's results.
  `classroom_access()` tells `web/account.js` whether to show the tab. When the database does not know
  the functions, the team gets the example class, which lives on the device.
* `migrations/20261216143448_classroom_invite.sql` (applied on 16 December 2026): the Classroom is hidden from members
  until it opens, planned for 12 January 2027. On the admin page the team gives single teachers access by email
  (`admin_classroom_teacher_add`) and opens it to every signed-in member (`admin_classroom_open`). Before opening:
  "Teachers we invite" in `web/terms.html`, "by invitation" in `web/privacy.html`, and the price for schools.

**Premium (16 December 2026, hidden).** `migrations/20261216173000_premium.sql` and the function `school` (deploy with
JWT verification off). Applied on 17 December 2026 with the mode hidden: visitors see nothing. `school` is not deployed yet.
* `premium_state` (one row) holds the mode (hidden, auto, open), the dates and the prices. Set the dates and prices with
  SQL in the database, never in this repository. Premium is bought
  only in the apps, through Apple and Google (`web/store.js`, `mobile/src/app.js`); `/premium` leads to the apps (their
  addresses are in `apps`). `pay_ready` is false until a purchase in the apps is tested, and
  Premium cannot be opened before. The switch is on the admin page.
* `premium_status()` tells the page what a visitor has. Closed: `{ open: false }`, and only the atlas team sees more.
  Open: every member has Premium until `launch_until`; after it a subscription, a paid class or an invitation is needed.
* `web/index.src.html` (`PLAN`, `planApply`) shows the buttons, `web/study.js` (`premium`, `leftToday`) keeps the ten
  answers a day, the daily challenge and the Premium tools, `web/premium.js` fills `/premium`, `/classroom` and `/join`.
  The limit is kept in the browser: it is a nudge, not a lock.
* A school that has paid: on the admin page give the teacher a last day and a number of students.
* The contact form on `/classroom` calls `school`, which writes to the CRM and mails hello@. No price is shown there.
* The team can look at the site as someone else: `/?plan=launch`, `/?plan=free`, `/?plan=off`, `/premium?as=regular`.
* At the opening: remove `noindex` from `web/premium.html` and `web/classroom.html`, and update the terms.

**Preview features (3 December 2026).** The study plan (exam, exam date, daily plan), practice tests, levels,
study progress on the map, the event and structured part of a tasting note, notebook folders and question reports
show only while `OWA.preview` is on. `web/account.js` turns it on after sign-in when `study_preview()` answers
access (the invited testers and `public.admins`), and off at sign-out. Everyone else sees the dashboard as coming soon. Everything they save lives in the existing
`atlas_items` rows (kind `study`, item `plan`; extra fields on `tasting` and `note` items), so they need no change
to the database, except the question reports above. To open them to every member, replace the `preview()` and
`PREVIEW` checks in `web/study.js` and `web/index.src.html`, translate the new texts and add the reports to the
privacy page.

The browser reads the project URL and the publishable key from `web/config.js`, with two switches: `accountsOpen`
(sign-in, profile, sync) and `foundingOpen` (the Founding form). Both stay `false` until the email settings below
are done; meanwhile My atlas, the notebook and the study work on the device, and /founding says it opens soon.

## Status (21 October 2026, opened the same evening)

Project `budizvexjzlbzzcmlaey` ("Open Wine Atlas", Zurich). Applied: the waitlist, accounts and study migrations;
the `founding` function is deployed with JWT verification off. Done since: delete_my_account(), Resend domain and key, the function secret, SMTP, URL configuration and email
templates; both switches are on. The steps, for a new project:

1. In the SQL editor, run the `delete_my_account()` part of `20261018010000_accounts.sql` (the API refused to apply
   a statement that deletes from `auth.users` without a confirmation, so it was left out).
2. Resend: verify `openwineatlas.com` (DNS records at GoDaddy) and create an API key.
3. Edge Functions > Secrets: `RESEND_API_KEY`.
4. The Authentication settings below.
5. `web/config.js`: `accountsOpen: true`, `foundingOpen: true`, then rebuild and deploy.

## Settings made in the Supabase dashboard

* Authentication > URL configuration: Site URL `https://openwineatlas.com`; redirect URLs
  `https://openwineatlas.com/**`, `https://open-wine-atlas.vercel.app/**`, `https://open-wine-atlas-*-wncr.vercel.app/**`.
* Authentication > Emails > SMTP: Resend (`smtp.resend.com`, port 465, user `resend`, password = Resend API key),
  sender `Open Wine Atlas <hello@openwineatlas.com>`.
* Authentication > Emails > templates "Magic link" and "Confirm signup": `templates/sign-in-code.html`, so the
  email carries a code as well as the link (the link only works on the device that asked for it).
* Edge Function `founding`: deployed with JWT verification off; it checks every request itself.

* `migrations/20261214000000_app_stores.sql` (applied 14 December 2026) and `functions/revenuecat`: what
  the App Store and Google Play ask for. Members block members (`block_member()`, `unblock_member()`,
  `my_blocked_members()`; `forum_visible()` hides a blocked member's posts from the member who blocked them), a word
  filter on forum posts (`moderation_words`, error `words`, admin list `admin_words()`), store subscriptions
  (`store_subscriptions`, written by the `revenuecat` webhook, read by `my_entitlement()`) and push tokens of the apps
  (`register_push()`). `revenuecat` is deployed (17 December 2026) with verify_jwt = false and needs no secret.

* `migrations/20261216000000_long_notes.sql` (applied 16 December 2026): shared tasting notes up to 6,000
  characters instead of 3,000, with the LWIN of the wine and the flawed mark.

* `migrations/20261216120000_import_for_member.sql`: the atlas team loads a
  member's tasting notes from the file the member sent (`admin_import_member()`, `admin_import_tastings()`, import dialog
  in My atlas, admins only). It only adds, skips what is there or was deleted, and every note arrives private.
