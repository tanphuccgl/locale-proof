# i18n Translation QA — Locale Proof

Catch translation-catalog defects before release without uploading locale files or executing project code. Locale Proof compares strict JSON catalogs inside VS Code and opens reports in new editor tabs. Originals stay unchanged.

![Locale Proof multi-locale release QA report](assets/workspace.png)

## Free two-file checks

- Compare a base and target JSON catalog for missing, extra, empty, and type-mismatched entries.
- See native VS Code diagnostics with exact target ranges and links to corresponding base messages.
- Run **Locale Proof: Open Safe Sample Report** for a synthetic English/Vietnamese result.
- Safely handle nested objects, arrays, and dots in keys; reject duplicate and prototype-sensitive keys.

## Optional Pro release QA

- Audit 2–50 locale files in one bounded run.
- Validate ICU MessageFormat syntax, placeholder names and types, required `other` branches, and target-locale CLDR plural categories through the FormatJS parser and `Intl.PluralRules`.
- Explicitly select i18next `{{name}}` placeholder analysis in Settings when needed.
- Open Markdown and JSON release reports containing key paths and findings, never translated values.
- Preview a pseudolocalized catalog in a new untitled JSON document. Parsed ICU syntax and placeholders are preserved; originals are never overwritten.

Pro plans are **$1.99/week**, **$9.99/year**, or **$19.99 lifetime**, handled by Polar. Weekly and yearly plans renew until canceled. There is **no free trial**. One license supports up to three installations. Free comparison stays usable without a license.

## Privacy and safety

Catalog parsing, diagnostics, reports, and pseudolocalization run locally. Locale Proof has no analytics and does not upload source. Only after explicit consent, license activation sends a key, activation ID, and random installation label to Polar. The key uses VS Code SecretStorage; a successful entitlement check is cached for up to 12 hours.

Inputs are limited to strict JSON files up to 2 MB, 40 nesting levels, and 50,000 entries; multi-locale audits accept at most 50 files. Duplicate keys, comments, malformed JSON, and prototype-sensitive keys are rejected. Locale Proof never imports or evaluates repository code.

Locale Proof is a static checker. It cannot see dynamic keys or runtime fallbacks, and cannot judge linguistic or cultural quality. i18next custom post-processors and unsupported framework transforms remain outside its analysis. Review reports and exercise the application before release.

## Commands

- `Locale Proof: Compare Two JSON Catalogs`
- `Locale Proof: Open Safe Sample Report`
- `Locale Proof Pro: Audit Multiple Locale Files`
- `Locale Proof Pro: Open Markdown Release Report`
- `Locale Proof Pro: Open JSON Release Report`
- `Locale Proof Pro: Preview Pseudolocalized Catalog`
- `Locale Proof: View Pro Plans`

Published by Phuc Apps.
