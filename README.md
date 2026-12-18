# RoninRecon

Travel photography, aerial film and FAA Part 107 drone work, from ground level to 400 feet.

A [RoninSec](https://roninsec.org/) brand. Live at https://roninrecon.com/

Static site, no build step. `.nojekyll` tells GitHub Pages to serve it as-is.

![RoninRecon homepage: "Ground level to 400 feet AGL" hero beside a canyon-rim photo](docs/screenshots/home.png)

## Screenshots

| Portfolio | Projects |
|---|---|
| ![Selected Work grid with category filters](docs/screenshots/portfolio.png) | ![Projects section featuring IntelScraperStudio](docs/screenshots/projects.png) |
| Filterable portfolio of stills and film, from `content/work.json`. | Project cards from `content/projects.json`. |

The page also has Film, Services, Search & Rescue (ISR), Kit, About and Contact sections.

## What lives where

| File | What it controls |
|---|---|
| `content/work.json` | Portfolio tiles: photos, video links, captions, filters, print checkout links |
| `content/projects.json` | Project cards (ISR tools, IntelScraperStudio, …) |
| `content/site.json` | Contact email, Formspree form ID, social handles |
| `media/images/` | Uploaded photos and screenshots |
| `index.html` | Layout, styles, and the fixed text (hero, services, SAR, kit, about) |
| `.pages.yml` | Settings for the browser editor |

## Permanent mirror

A copy of the site lives at https://r0n1n9.github.io/roninrecon-mirror/ with no custom domain, so it
keeps working even if roninrecon.com lapses. It is published by the sync workflow in the public repo
`R0N1N9/r0n1n9.github.io` (source: `mirror/sync.yml` in `R0N1N9/roninsec`), which also mirrors
roninsec.org. Every 6 hours, or when run by hand, it checks out this repo and runs
`scripts/build-mirror.sh`: that copies the site without `CNAME`, points absolute
`https://roninrecon.com/` links at the mirror and swaps the footer note between the
`<!--mirror-note-->` markers. No token or secret is involved. GitHub Pages limits: 1 GB per site
(shared with the roninsec.org copy), 100 MB per file, about 100 GB of traffic a month.

## Editing in the browser (Pages CMS)

1. Go to https://app.pagescms.org and sign in with GitHub.
2. Pick the `R0N1N9/roninrecon` repository.
3. Edit **Portfolio**, **Projects** or **Contact & settings**. Upload photos from the image field.
4. Save. The change is committed to GitHub and the live site updates within a minute or two.

Photo tips: export JPGs at 2000 px on the long edge or less and under ~1 MB each, then see
[Protecting the photos](#protecting-the-photos). Put videos on
YouTube or Vimeo and paste the link into **Video link**.

## Selling prints

A tile sells a print when it has a **Print checkout link** in Pages CMS (`print_url` in
`content/work.json`). The tile gets a Print tag, the photo viewer gets a **Buy a print** button that
opens the link in a new tab, and a **For sale** filter appears. Tiles with no link look exactly as
before, so only the pieces you choose are offered. **Digital download checkout link**
(`download_url`) works the same way.

A photo with no print link shows **Request a print or digital copy** in the viewer instead. It
fills the contact form with the photo's name and the Prints type, so the request arrives in the
same inbox as every other message.

The site takes no payments and holds no keys. Each link is any `https://` checkout you control:

1. In Stripe, create a product for the photo (one price per size) and a Payment Link for it, with
   **Collect shipping address** turned on.
2. Paste the link into the tile's **Print checkout link**, and a label such as `From $60` into
   **Print price label**.
3. When Stripe emails you an order, place it with the print lab (Prodigi's manual order form:
   pick the paper and size, upload the full-resolution master, enter the buyer's address). The lab
   prints and ships it.

The photos in `media/images/` are web-sized (about 2000 px). Print from the full-resolution
masters, which stay off this repo.

A Stripe Payment Link does not hand over a file by itself, so point **Digital download checkout
link** at a checkout that delivers one. **Contact & settings → Print shop note** is one optional
line under the buttons (paper, sizes, where you ship).

## Protecting the photos

Anything a browser can show can be screenshotted, so these are speed bumps, not locks:

- **Web size only.** Site photos are capped at 2000 px on the long edge. Full-resolution masters
  stay off this repo and only go to the print lab or a buyer.
- **Copyright in the file** and a small `© RoninRecon` mark in the lower right corner.
- **No right-click save or drag-to-save** on photos.

After adding photos, run this before committing (Pillow 10.1 or newer, `pip install Pillow`):

```sh
python3 scripts/protect-images.py           # resize, mark and tag anything new
python3 scripts/protect-images.py --check   # list files that still need it
```

It skips files it has already handled. Photos uploaded through Pages CMS arrive unprotected, so
run it after those too.

To look for copies, drop a photo into [Google Lens](https://lens.google.com) or
[TinEye](https://tineye.com) every few months, starting with the pieces that sell. If one turns up
somewhere it shouldn't, the copyright in the file and your master are the proof you made it.

## The contact form

The form sends through [Web3Forms](https://web3forms.com), because GitHub Pages has no server.
Messages go to the inbox the access key was created with (roninsec42@proton.me), with subjects
that start with `[RoninRecon]`. Web3Forms forwards each message and doesn't store it.

To use a different key, paste it into **Contact & settings → Web3Forms access key** in Pages CMS
and save. Leave it empty and the form asks visitors to email you instead.

## Editing text by hand

Fixed text lives in `index.html`. Search for the sentence you want to change, edit the words between
the tags, and commit. Anything inside `< >` is structure; leave it alone.

## Previewing locally

`python3 -m http.server 8080` in this folder, then open http://localhost:8080. Opening `index.html`
directly from disk won't load the content files.
