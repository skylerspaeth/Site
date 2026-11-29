# TODO

## Later: photo hosting and DNS (parked until the site is fleshed out locally)

- [ ] Decide whether to move `skylerspaeth.com`'s DNS from AWS Route 53 to Cloudflare. The free R2 setup needs the photo domain's DNS on Cloudflare; a single `media` record in Route 53 won't work. The alternative is a separate domain just for photos.
- [ ] Check how easily the Route 53 records, currently in Terraform, port to the Cloudflare Terraform provider. Things to look for:
  - Alias records need to become `CNAME` records (Cloudflare allows one on the root domain).
  - A Route 53 record with several values becomes one Cloudflare record per value.
  - Records pointing at existing services should be DNS only (not proxied).
  - Compare every record, especially email (MX, TXT), before switching nameservers, and keep the Route 53 records until the move is confirmed.
- [ ] Then follow "One-time photo hosting setup (Cloudflare)" in `README.md`. Until then a deployed build shows placeholders instead of post and series photos.
