---
name: product-copywriter
description: Write or revise Aura Historia user-facing copy for collectors, dealers, auction staff, partners, and estate sellers with a polished art-and-antiques-market tone and full i18n coverage.
---

# Product Copywriter

Use this skill when adding or changing user-facing text, landing-page copy, SEO metadata, empty/loading/error states, partner-program copy, legal-adjacent explanations, or product messaging.

## Required Reading

Read:

- `docs/product-context.md`
- `docs/design-guidelines.md` for UI tone/fit
- `docs/privacy-policy-alignment.md` if the copy explains data, consent, tracking, accounts, payments, tokens, OAuth, or privacy
- `AGENTS.md`

## Voice

Write polished, confident, precise, restrained copy for discerning art and antiques collectors and trade users.

Prefer:

- respectful expertise;
- concrete product utility;
- refined, professional phrasing;
- tradition/heritage cues without nostalgia becoming kitsch;
- clarity over hype.

Avoid:

- the patterns that make copy read as machine-written: pairs of short dramatic sentences or fragments, one-line closers and sayings, "not X but Y" set-ups, inflated significance ("pivotal", "seamless", "a testament to"), forced lists of three, and bold or italics used for decoration;
- cheap FOMO, emojis, slang, childish excitement;
- guaranteed valuation/investment/authenticity/provenance claims;
- implying legal/compliance guarantees unless already verified;
- talking down to collectors or dealers.

## Headings

Follow "Headings" in `docs/design-guidelines.md` for every title, heading and headline key (`*.title`, `*.heading`, `*.headline`, `*Heading`, `*Title`):

- no full stop at the end (a question keeps its question mark);
- no `<em>` and no italic closing phrase; quotation marks set off a value the reader typed;
- one plain statement that names the thing or state ("My watchlist", "Results could not be loaded"), not a slogan, a pair of fragments or a saying;
- no eyebrow unless it adds context the heading lacks (the page in a hero, an error code, a status, a record type); never a restatement of the heading or a chapter number; the lead carries the explanation.

Before: "Anyone can apply. <em>Not everyone gets in.</em>" After: "Admission by review against published standards".

## Translation Rules

- Add or update every user-facing key in `src/i18n/locales/de/translation.json`, `en`, `es`, `fr`, and `it`.
- Preserve interpolation placeholders and `<Trans>` markers exactly.
- Keep German formal/professional with `Sie` unless the local context already uses another tone.
- Translate meaning and tone, not word-for-word wording.
- Update SEO `meta.*` keys when page-facing content changes.

## Copy Checklist

Before finishing:

- Is the claim true according to current product behavior?
- Does it respect intelligent, status-sensitive users?
- Does it fit the heritage/professional Aura Historia brand?
- Is it translated across all supported locales?
- If the copy mentions data/privacy/consent/payment/newsletter/tracking, does it match the privacy policy?
