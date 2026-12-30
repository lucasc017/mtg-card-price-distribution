# Card Price Splitter

A privacy-first Angular app for distributing a Magic: The Gathering purchase total across
individual cards. It runs as a static site on GitHub Pages: there is no backend, account,
analytics, browser storage, or runtime network request.

## How it works

All monetary values are parsed directly into integer cents and all arithmetic uses TypeScript
`bigint`. For a total of `T` cents and `N` cards:

```text
base = floor(T / N)
remainder = T mod N
```

The remainder number of cards receive `base + 1` cents and the other cards receive `base` cents.
That guarantees an exact total and a maximum within-set difference of one cent.

The multiple-set calculator allocates tax and optional shipping by the largest-remainder method:
each set receives the floor of its proportional entitlement, then remaining cents are assigned in
descending fractional-remainder order. Original set order deterministically resolves ties.

## Local development

Requirements: Node.js 22 or newer.

```bash
npm ci
npm test
npm start
```

Create a production build:

```bash
npm run build -- --base-href /mtg-card-price-distribution/
```

The GitHub Actions workflow tests and builds `main`, then deploys the browser bundle to GitHub
Pages. Enable **Settings → Pages → Source: GitHub Actions** in the repository settings.

## Security and privacy

The calculator accepts only non-negative dollar values with at most two decimal places and
positive whole-number card counts. Inputs remain in Angular form controls in memory and are
discarded on reload. No user-entered values are interpolated as HTML or sent to a service.

## Themes

The theme picker supports System, Light, and Dark modes. System follows the device color
preference, while a manually selected theme applies only for the current page session; no
preference is stored in the browser. To add another color scheme, add a registered option in
`src/app/theme.service.ts` and define its semantic token overrides in `src/styles.css`.
Component styles should use those tokens rather than hard-coded colors.

## License

MIT. See [LICENSE](LICENSE).
