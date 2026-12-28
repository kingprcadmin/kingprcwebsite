# King Presbyterian Reformed Church website

Static site for https://kingpres.com, served by GitHub Pages from the `main` branch.

- `index.html` — home page (welcome and links to each page)
- `about.html` — Beliefs and Commitments
- `leadership.html` — moderator and elders
- `sermons.html` — SermonAudio sermon browser
- `visit.html` — Plan a Visit: times, address, contact, building photo and map
- `bulletin.html` — weekly bulletin; shows the bulletin published from the bulletin builder (`bulletin/current.json`), or `bulletin/current.pdf` when there is only a PDF
- `bulletin-builder.html` — the bulletin builder, for whoever prepares the bulletin. It is not in the menu, the sitemap or search engines; open it at `https://kingpres.com/bulletin-builder.html`. Choose the psalms, verses and tunes from the dropdowns, type the readings and sermon, drag the parts of the service into order, then print the folded booklet, save it as a PDF, or press Publish to post it to the Bulletin page. Everything typed is kept in the browser on that device, so use "Save a backup file" to move it to another device.
  - Access: one password opens the builder on every device. The first time, the builder is connected to this repository with a fine-grained GitHub access token (this repository only, Contents: Read and write). The token is encrypted with the password and stored in `bulletin/access.json`; the password decrypts it in the browser. That file is public, so the password is what protects publishing and should be hard to guess. To cut off access at once, delete the token on GitHub; to change the password, use "Change the password" in the builder.
  - Record: each week that is published or finished ("Start next week's bulletin") is added to `bulletin/record.json` (sermon texts and titles, psalms, tunes, readings), so the record in the builder is the same on every device. "Open the record" shows it by date, by sermon, by psalm and by tune, and downloads it as a spreadsheet.
  - Past bulletins: a copy of each bulletin (its pages and editable contents) is kept in `bulletin/archive/DATE.json` when it is published or the next week is started. The builder lists them to view, edit again or delete.
  - Publish writes `bulletin/current.json` to `main` through the GitHub API (cover, order of worship and back page; the notes page is left out). "Unpublish" deletes that file.
  - `assets/bulletin-builder.css`, `assets/bulletin-builder.js` — its styles and code
  - `assets/bulletin-sheet.css` — the look of the bulletin itself, shared by the builder and the Bulletin page
  - `assets/psalter-data.js` — the psalm, verse and tune lists (Scottish Metrical Psalter, 1650; tune names, metres and suggested tunes from the Glorify and Enjoy app data). Generated from the app's `docs/data/psalter.json` and `docs/music/*.json`; do not edit by hand.
- `assets/site.css` — styles. Colours: aubergine `#3d2a38`, gold `#b8913f` (`#d6b25c` on aubergine), plum `#6b3a54` (labels, links and card tops on light pages), cream `#f6f1e8`. Type matches the Rhode Island site: Cinzel for small capitals (labels, menu, buttons), Cormorant Garamond for headings, Source Sans 3 for body text.
- `assets/logo/` — the church logo:
  - `kpc-wordmark-navy.svg`, `kpc-wordmark-cream.svg` — the KING wordmark with transparent backgrounds, for light and dark backgrounds
  - `kpc-wordmark-on-white.svg`, `kpc-wordmark-on-navy.svg` — the same with a white or navy background
  - `kpc-icon-navy.svg`, `kpc-icon-cream.svg` — the crowned K over North Carolina, transparent
  - `kpc-icon-on-navy.svg`, `kpc-icon-on-white.svg` — the same on a square tile
  - `kpc-app-icon.svg` — the crowned K alone, for app and browser icons
  - `kpc-crown.svg` — the crown from the logo, used as a small ornament (coloured with a CSS mask)
  - `kpc-wordmark-black.svg` — the KING wordmark in black, for the printed bulletin
- `favicon.svg`, `apple-touch-icon.png` — browser tab and phone home-screen icon (the crowned K)
- `assets/prc-*.svg` — the earlier PRC mark, no longer used on the pages
- `404.html` — page-not-found page
- `CNAME` — custom domain for GitHub Pages
- `robots.txt`, `sitemap.xml` — for search engines; add any new page to `sitemap.xml`

To post a bulletin, press Publish in the bulletin builder. (The older way still works when nothing has been published: upload a PDF as `bulletin/current.pdf`.)
