# Site

## Development

```bash
pnpm dev
```

The site is served at http://localhost:4321.

## Adding photos to a post or series

1. Put the photos (JPEG, PNG or WebP) in the post's or series' folder, `src/content/posts/<slug>/` or `src/content/series/<slug>/`, and use them in that folder's `index.md`.
2. Run `pnpm photos`. It records the dimensions of the photos each `index.md` uses and uploads new ones to Cloudflare R2. Photos that aren't used are skipped, with a warning at the end. Before that, `.jpeg` files are renamed to `.jpg`, and TIFFs (e.g. video frames saved on a Mac) are converted to JPEG and moved to the Trash (this needs macOS). It lists the `index.md` lines you then need to change to the new names. It exits with an error if an `index.md` names a photo that doesn't exist.
3. Commit `index.md` and `src/data/photo-sizes.json`. The photos themselves stay out of git, so keep your own backup.

A post or series with a photo that hasn't been through `pnpm photos` shows an error until you run it.

## One-time photo hosting setup (Cloudflare)

1. Add `skylerspaeth.com` to Cloudflare on the free plan. Before changing the nameservers at your registrar, compare the imported DNS records with the current ones (AWS Route 53), especially email (MX, TXT) and any alias records.
2. Under **Storage & databases > R2 > Overview**, complete the checkout to add R2, then create a bucket.
3. In the bucket's **Settings > Custom Domains**, add `media.skylerspaeth.com`.
4. Under **Images > Transformations**, select the domain and turn transformations on.
5. Run `pnpm exec wrangler login`.
6. Set `media.baseUrl` and `media.bucket` in `src/data/config.js`, then run `pnpm photos`.

R2 is free up to 10 GB, 1 million writes and 10 million reads a month, and bills beyond that. Image transformations on the free plan stop at 5,000 unique ones a month without charging.
