# Karen Su — Portfolio (2026)

Hand-written static site. No build step, no framework, no jQuery.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Landing page (hero, selected work, about strip, contact) |
| `styles.css` | Single stylesheet. Design tokens at the top; light + dark themes |
| `main.js` | Theme toggle, footer year, sticky-header border, scroll reveal |
| `favicon.svg` | Monogram favicon |
| `assets/img/` | Case-study cover images + portrait |
| `assets/KarenSu_Resume.pdf` | Resume linked from the closing section |

## Local preview

```bash
npx serve -l 8000
# open http://localhost:8000
```

## Still to do (next pass)

- Convert cover images to WebP/AVIF for a lighter payload.
- Add a real Open Graph share image.

## Password-protected case studies

`sftool.html` holds its case study encrypted with AES-256-GCM (key derived from the password
with PBKDF2), so the content, images included, can't be read without the password.
`lock.js` shows the password modal (on the homepage cards and on direct visits) and decrypts
in the browser. All protected pages share one password; unlocking one unlocks them all until the tab is
closed. To protect another page, add it to `PAGES` in `private/encrypt.js` and give its
homepage card `data-locked="<id>"`.

`cardhomepage.html` is **partly** protected: Role & Scope and Problem are public, and everything
from Solution down is encrypted into an inline unlock panel. Edit the protected part in
`private/cardhomepage-locked.html` (images go in `private/cardhomepage/img/`), then rebuild.
`prefill.html` works the same way: edit `private/prefill-locked.html` (images in `private/prefill/img/`,
all with placeholder data only).
To partly protect another page, put `<!-- locked-section:start ID -->` / `<!-- locked-section:end -->`
markers where the lock should go and add it to `SECTIONS` in `private/encrypt.js`.

The editable source lives in `private/`, which is git-ignored and must never be published.
After editing anything in `private/`, rebuild from the project root:

```bash
sh private/build-protected.sh "the password"
```

This regenerates every protected page and `lock-data.js`.

## Deploy

Drop the folder contents at the root of the `karen-su.github.io` repo (or any static
host). Everything is relative-path safe.
