# Vyoma USA — landing page (frontend)

React 18 (JSX), plain CSS, bundled with webpack. No TypeScript, Tailwind or Vite.

## Run

```bash
cd frontend
npm install
npm start          # http://localhost:3000
npm run build      # production files in frontend/build/
```

## Where things live

| What | File |
|---|---|
| All organisation facts, figures, links and image sources | `src/utils/constants.js` |
| Page composition (section order) | `src/pages/public/Home.jsx` |
| Header / nav, hero, footer, donation section | `src/components/public/` |
| Other sections and contact form | `src/components/public/home/` |
| Design tokens (colours, fonts, spacing) | `src/styles/variables.css` |
| Mobile-first styles / larger-screen layouts | `src/styles/public.css` / `src/styles/responsive.css` |
| SEO meta tags and JSON-LD | `public/index.html` |

## Before launch

- **Photos** are linked from Unsplash and Wikimedia Commons. Download them into `public/assets/images/` (or swap in Vyoma's own photography) and update `IMAGES` in `constants.js`.
- **Contact form**: with no API set, it opens the visitor's email app addressed to support@vyomausa.org. To post to an API instead, build with `CONTACT_ENDPOINT=https://… npm run build`. It expects a JSON POST of `{ name, email, phone, topic, message }`. The form has a honeypot field, a minimum fill time and a per-session cooldown. Add server-side checks too (rate limiting, CAPTCHA such as Cloudflare Turnstile) once a backend receives submissions.
- **Fonts**: Tiro Devanagari Sanskrit and Source Sans 3 load from Google Fonts. To self-host, put the font files in `public/assets/fonts/`, add `@font-face` rules and remove the Google Fonts link in `index.html`.
- **Sanskrit on screen** (triad, Māheśvara Sūtras band, mission line, Devanagari numerals): have a Sanskrit reviewer check it.
