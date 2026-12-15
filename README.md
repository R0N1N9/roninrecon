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
| `content/work.json` | Portfolio tiles: photos, video links, captions, filters |
| `content/projects.json` | Project cards (ISR tools, IntelScraperStudio, …) |
| `content/site.json` | Contact email, Formspree form ID, social handles |
| `media/images/` | Uploaded photos and screenshots |
| `index.html` | Layout, styles, and the fixed text (hero, services, SAR, kit, about) |
| `.pages.yml` | Settings for the browser editor |

## Permanent mirror

A copy of the site lives at https://r0n1n9.github.io/roninrecon-mirror/ with no custom domain, so it
keeps working even if roninrecon.com lapses. `.github/workflows/mirror.yml` rebuilds it on every push
to `main` (or run it by hand from the Actions tab): `scripts/build-mirror.sh` copies the site without
`CNAME`, points absolute `https://roninrecon.com/` links at the mirror and swaps the footer note between
the `<!--mirror-note-->` markers, then the job force-pushes one commit to `R0N1N9/roninrecon-mirror`.

One-time setup: a public repo `R0N1N9/roninrecon-mirror` with Pages serving `main` / root, an SSH
deploy key with write access on that repo, and its private half in this repo's secret
`MIRROR_DEPLOY_KEY`. Without the secret the workflow skips. GitHub Pages limits: 1 GB per site,
100 MB per file, about 100 GB of traffic a month.

## Editing in the browser (Pages CMS)

1. Go to https://app.pagescms.org and sign in with GitHub.
2. Pick the `R0N1N9/roninrecon` repository.
3. Edit **Portfolio**, **Projects** or **Contact & settings**. Upload photos from the image field.
4. Save. The change is committed to GitHub and the live site updates within a minute or two.

Photo tips: export JPGs at about 2000 px on the long edge and under ~1 MB each. Put videos on
YouTube or Vimeo and paste the link into **Video link**.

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
