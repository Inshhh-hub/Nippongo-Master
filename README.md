# NIPPONGO MASTER

A Japanese course from the first hiragana to JLPT N1. Built with Next.js, Tailwind CSS and (optionally) Supabase.

## Put it online

1. **GitHub.** Create an empty repository. Unzip this project, then in the project folder run:

   ```bash
   git init
   git add .
   git commit -m "Nippongo Master"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
   git push -u origin main
   ```

   No terminal? On the new repository's page choose **uploading an existing file** and drag in everything **inside** the `nippongo-master` folder. `package.json` must be at the top level of the repository.

2. **Vercel.** Go to vercel.com, choose **Add New > Project**, import the repository and press **Deploy**. Keep the default settings.

The app now works. Visitors can use it without an account (progress stays in their browser) or sign in to keep progress on every device.

## Accounts (progress on every device)

This copy is already linked to your Supabase project `nippongo-master`, and its tables are set up. One step is left after your first deploy:

In Supabase open **Authentication > URL Configuration**. Set **Site URL** to your Vercel address and add `https://YOUR-APP.vercel.app/settings` to **Redirect URLs**, so email links return to the app.

### Use a different Supabase project

1. Create the project, open **SQL Editor > New query**, paste all of `supabase/schema.sql` and press **Run**.
2. In Vercel open **Settings > Environment Variables** and add `NEXT_PUBLIC_SUPABASE_URL` (project URL) and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public key). They override the values in `lib/supabase.js`.
3. Redeploy.

Never put the service role (secret) key in Vercel or in the code.

Optional: `npm run seed` copies the course content into database tables. The app does not need this. It reads its content from `public/data`.

## Run it on your computer

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## What is inside

| Part | Content |
| --- | --- |
| Course | 337 lessons: hiragana, katakana, then N5 to N1. Each ends with a test |
| Kana | All basic, voiced and combined sounds, plus katakana for foreign words |
| Kanji | 2,383 characters with animated stroke order and tracing |
| Vocabulary | 8,027 words in 18 topics |
| Grammar | 120 points, each with positive, negative and past examples |
| Listening | 20 dialogues, announcements, talks and stories, plus 30 quick-reply items |
| Reading | 16 passages with questions |
| Mock exams | Generated for each level from the content above |

### Folders

- `app/` pages, `views/` one file per section, `components/` shared pieces, `lib/` logic
- `lib/quiz.js` question generators, `lib/progress.js` spaced repetition, streaks and badges
- `lib/strokes.js` handwriting comparison, `lib/store.js` saving and Supabase sync
- `public/data/` course content as JSON, `public/audio/` recordings
- `supabase/schema.sql` database tables and security rules

## Good to know

- **Audio.** Kana, N5 and N4 words, dialogues and all grammar examples are included as computer-generated speech. Everything else uses the Japanese voice on the visitor's device. The app says so when a device has none.
- **Speaking.** Scoring uses the browser's speech recognition (Chrome, Edge, Safari). Elsewhere, learners can record themselves and compare by ear. The microphone needs https, which Vercel provides.
- **JLPT.** There is no official kanji or vocabulary list. Levels follow widely used community lists. All exam questions are original and are not past papers.
- **Automatic content.** Lesson order, word topics, and the readings and word-by-word notes under sentences were produced by software. The grammar, reading and listening texts were written by an AI. Have a teacher check anything you plan to publish or sell.

See `CREDITS.md` for data licences. Keep that file and the Sources note in Settings if you share the app.
