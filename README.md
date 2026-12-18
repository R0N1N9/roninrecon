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
| `content/shop.json` | Shop: open or closed, print sizes, prices, shipping |
| `worker/` | Checkout service for the shop (Cloudflare Worker, holds the Stripe key) |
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

## Selling prints and downloads

Visitors open a photo, pick a print size or the digital download, add it to a cart and pay on
Stripe's checkout page. A print order asks for a shipping address there; a download-only order
goes straight to payment. The site itself takes no payments and holds no keys.

| Where | What you set |
|---|---|
| Pages CMS → **Shop** (`content/shop.json`) | Open or closed, print sizes and prices, download price, flat shipping, countries |
| Pages CMS → **Portfolio** → a photo | **Sell prints of this photo**, **Sell a digital download of this photo** |
| `worker/` | The checkout service, a Cloudflare Worker that holds the Stripe key |

Only photos you tick are sold, and a size priced 0 is not offered. A ticked photo gets a Print
tag and a place under the **For sale** filter. Every other photo shows **Request a print or
digital copy**, which fills the contact form with the photo's name. The shop stays hidden until
it is open *and* has a checkout service address.

### Turning it on

1. Create a Stripe account, then a restricted key with **Checkout Sessions: Write**.
2. Deploy the checkout service and give it the key:
   ```sh
   cd worker
   npx wrangler deploy
   npx wrangler secret put STRIPE_SECRET_KEY
   ```
3. In Pages CMS → **Shop**, paste the Worker's `https://…workers.dev` address into **Checkout
   service address**, set the prices and shipping, and turn on **Shop is open**.
4. Tick **Sell prints** on the photos you want to offer.

The Worker reads prices from the live `content/shop.json` and `content/work.json` on every order,
so a price change in Pages CMS needs no redeploy and a tampered cart can't change what is charged.
Use a `sk_test_…` key first: Stripe's test card `4242 4242 4242 4242` runs the whole flow for free.

### When an order comes in

Stripe emails you and shows the order under Payments, with one line per item such as
`moonlit-switchbacks | Print, 12 × 18 in x1` and the shipping address. Place it with the print lab
(Prodigi's manual order form: pick the paper and size, upload the full-resolution master, enter
the buyer's address). The lab prints and ships it. The photos in `media/images/` are web-sized;
always print from the masters, which stay off this repo.

### Digital downloads

After paying, the buyer lands back on the site with a download link. For that the Worker needs the
masters in a private Cloudflare R2 bucket, one file per photo named like the site image
(`moonlit-switchbacks.jpg`); see the commented lines in `worker/wrangler.toml`. A link only works
for the order that paid for that photo. Without the bucket, the buyer is told the file will be
emailed within a day, and sending it is on you.

### One-off links

A photo can instead carry its own **Print checkout link** or **Digital download checkout link**
(any `https://` checkout, such as a Stripe Payment Link). It shows as a Buy button that opens the
link, outside the cart.

Tests for the checkout service: `cd worker && npm test`.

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
