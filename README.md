# Site

## Development

```bash
pnpm dev
```

The site is served at http://localhost:4321.

## Adding photos to a series

1. Put the JPEGs in `src/content/series/<series>/` and list them in that folder's `index.md`.
2. Run `pnpm photos`. It records their dimensions and uploads new ones to Cloudflare R2.
3. Commit `index.md` and `src/data/photo-sizes.json`. The photos themselves stay out of git, so keep your own backup.

## One-time photo hosting setup (Cloudflare)

1. Add `skylerspaeth.com` to Cloudflare on the free plan. Before changing the nameservers at your registrar, compare the imported DNS records with the current ones (AWS Route 53), especially email (MX, TXT) and any alias records.
2. Under **Storage & databases > R2 > Overview**, complete the checkout to add R2, then create a bucket.
3. In the bucket's **Settings > Custom Domains**, add `media.skylerspaeth.com`.
4. Under **Images > Transformations**, select the domain and turn transformations on.
5. Run `pnpm exec wrangler login`.
6. Set `media.baseUrl` and `media.bucket` in `src/data/config.js`, then run `pnpm photos`.

R2 is free up to 10 GB, 1 million writes and 10 million reads a month, and bills beyond that. Image transformations on the free plan stop at 5,000 unique ones a month without charging.
