# King Presbyterian Reformed Church website

Static site for https://kingpres.com, served by GitHub Pages from the `main` branch.

- `index.html` — home page (welcome and links to each page)
- `about.html` — Beliefs and Distinctives
- `leadership.html` — moderator and elders
- `sermons.html` — SermonAudio sermon browser
- `visit.html` — Plan a Visit: times, address, contact, building photo and map
- `bulletin.html` — weekly bulletin; shows `bulletin/current.pdf` when that file exists
- `assets/site.css` — styles. Colours match the logo: midnight navy `#0a1a33`, gold `#c79d36` (`#d8b04a` on navy), cream `#f6f1e4`. All text is set in Charis SIL, the web version of Charter, the logo's typeface.
- `assets/logo/` — the church logo:
  - `kpc-wordmark-navy.svg`, `kpc-wordmark-cream.svg` — the KING wordmark with transparent backgrounds, for light and dark backgrounds
  - `kpc-wordmark-on-white.svg`, `kpc-wordmark-on-navy.svg` — the same with a white or navy background
  - `kpc-icon-navy.svg`, `kpc-icon-cream.svg` — the crowned K over North Carolina, transparent
  - `kpc-icon-on-navy.svg`, `kpc-icon-on-white.svg` — the same on a square tile
  - `kpc-app-icon.svg` — the crowned K alone, for app and browser icons
- `favicon.svg`, `apple-touch-icon.png` — browser tab and phone home-screen icon (the crowned K)
- `assets/prc-*.svg` — the earlier PRC mark, no longer used on the pages
- `404.html` — page-not-found page
- `CNAME` — custom domain for GitHub Pages
- `robots.txt`, `sitemap.xml` — for search engines; add any new page to `sitemap.xml`

To post a bulletin, upload the PDF as `bulletin/current.pdf` (replacing the previous one).
