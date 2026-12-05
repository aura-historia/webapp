# Web Platform Guidelines

How this project uses [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance), the
skill maintained by the Chrome, Edge, Firefox and MDN teams that gives coding agents current HTML,
CSS and client-side JavaScript practice with browser-support data.

## How it is installed

`modern-web-guidance` is a dev dependency. `pnpm-workspace.yaml` grants it `skills: true`, so
`pnpm install` links the skill into `.agents/skills`, `.claude/skills` and `.github/skills` (the
linked folders are git-ignored). The version is pinned by `pnpm-lock.yaml` and updated like any other
dependency. The package also links a `chrome-extensions` skill, which this project does not use.

## When to use it

Use it **before** writing or changing markup, CSS, layout, animation, forms, dialogs and other
overlays, images, focus handling, or client-side JavaScript that touches the DOM, dates, URLs or
storage. Skip it for backend calls, generated code, tooling, tests and copy changes.

Run the project script, not `npx …@latest` as the skill text says. The script uses the pinned
version, needs no network, and turns off the CLI's usage reporting to Google:

```bash
pnpm web-guidance search "light dismiss dialog"
```

```bash
pnpm web-guidance retrieve light-dismiss-a-dialog
```

- Search with a short generic query for one capability (`"sticky header scroll state"`), without
  framework or feature names.
- Retrieve the matching guide and, where it applies, the discipline guide (`forms`, `accessibility`,
  `html`, `css`, `js`, `performance`, `security`, `privacy`).
- The guides are written for plain HTML, CSS and JavaScript. Translate them to React, Tailwind and the
  existing primitives; do not replace a Radix primitive with a native element only because one exists.
- The design system and `docs/design-guidelines.md` decide how things look. The guides decide how they
  are built. Where they disagree on something visible, change the design file first.
- `docs/hydration-guidelines.md` still applies: guard browser APIs, and load polyfills with `import()`
  in client effects.

## Browser support

Compatibility matters to our audience, so the floor is pinned rather than following a tool default:

| Browser | Minimum |
|---|---|
| Chrome, Edge (and other Chromium browsers) | 111 |
| Firefox | 128 |
| Safari, iOS Safari | 16.4 |

It is set as `BROWSER_FLOOR` (`build.target` and `build.cssTarget` of the client build) in
`vite.config.ts`. The versions are Tailwind v4's minimum, which the styles already depend on;
Firefox is higher than the Chrome 111 era (spring 2023) for that reason. iPhone 8 and iPhone X
stop at iOS 16, so Safari 16.4 keeps them supported. The Worker build keeps the Cloudflare plugin's target, since it runs on the current
`workerd` runtime.

- Vite lowers syntax to the floor but never polyfills built-ins or Web APIs. A built-in or API the
  floor lacks needs feature detection and a fallback, as `AbortSignal.any` in
  `src/features/service-status/api/serviceStatusQuery.ts` shows. This includes DOM APIs, which
  `lib` does not limit.
- Raise the floor only after a deliberate evaluation: visitor analytics for the browsers left
  behind, the devices that cannot update past them, and Tailwind's own floor. Change
  `BROWSER_FLOOR`, `lib` in `tsconfig.json` and this table in the same change.

The Baseline tiers below apply within the floor:

- **Baseline Widely available and in every floor browser:** use freely, no fallback. Widely available
  alone is not enough: the tier moves forward every month, the floor does not.
- **Baseline Newly available:** allowed when it is a progressive enhancement (browsers without it keep
  today's behaviour) or when the guide's fallback is implemented.
- **Limited availability:** only as a progressive enhancement behind feature detection.
- Do not add a polyfill dependency without discussing it first; prefer a small local fallback or a
  different design.
- TypeScript's `lib` in `tsconfig.json` (`ES2023`) is the limit for JavaScript built-ins and
  matches the floor. `Object.groupBy`, `Map.groupBy` and `Promise.withResolvers` (ES2024) need
  Safari 17.4, so they stay out until the floor moves.

## Auditing existing code

```bash
pnpm web-guidance legacy-scan src --json
```

`legacy-scan` checks deterministic rules for about a fifth of the guides. Check every finding against
its `keepWhen` / `dropWhen` rubric before changing code, and treat an empty result as "no known legacy
pattern", not as "follows the guides". A full audit reads the discipline guides against the code; the
one from November 2026 is tracked in [#1344](https://github.com/aura-historia/webapp/issues/1344) and
its child issues.

## Security headers

`SECURITY_HEADERS` in `src/lib/server/securityHeaders.ts` is the site-wide set. `src/server.ts` adds
it to Worker-rendered responses; the `/*` rule in `public/_headers` gives prerendered pages and static
files the same lines, and a test keeps the two equal. Change them together.

- **Framing:** `frame-ancestors 'self' https://admin.shopify.com https://*.myshopify.com` on every
  route, and no `X-Frame-Options`, which cannot name Shopify. The embedded Shopify app runs on its own
  origin and opens the OAuth consent page at the top level, but a framing error was seen in the
  embedded flow before, so the allowance stays until the flow is shown to work without it. Narrowing
  it to the routes Shopify embeds is tracked in [#1427](https://github.com/aura-historia/webapp/issues/1427).
- **HSTS:** `max-age=31536000; includeSubDomains`. For a year after a visit, browsers open
  `aura-historia.com` and every subdomain only over HTTPS and allow no click-through on certificate
  errors. This does not pin a certificate: a fixed or renewed certificate works at once. The rule it
  sets is that every hostname under the domain serves valid HTTPS, including a new subdomain from its
  first day (for example one created for an email, status or marketing tool) and any local development
  hostname. Links and images on other hosts are not affected. `preload` is a separate decision:
  leaving the browsers' preload list takes months.
- **Referrer:** `strict-origin-when-cross-origin`, the browser default. A response may set a stricter
  policy itself (the OAuth broker and newsletter confirmation use `no-referrer`); the Worker keeps it.
  Do not put `no-referrer` on dealer or listing images: it hides nothing that matters for privacy
  (the IP address is sent either way) and can get past a dealer's referrer-based hotlink protection,
  which copyright treats as circumvention ([#1427](https://github.com/aura-historia/webapp/issues/1427)).
- **Permissions:** `camera=(), microphone=(), geolocation=(self)`. Search asks for the location; add
  a feature here before code starts using it.
- **Not yet:** a script-restricting Content Security Policy and COOP are tracked in #1427; test
  `/oauth/authorize` before adding COOP.
