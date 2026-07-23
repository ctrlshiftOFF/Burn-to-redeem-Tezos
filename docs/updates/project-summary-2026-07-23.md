# Project summary — Burn to Redeem (Tezos)

Snapshot for humans and for the GitHub → Discord → Hermes drafting pipeline.
Written 2026-07-23 so a push carries a real diff, not an empty commit.

## What it is

Burn to Redeem is a Tezos app where artists create **swap campaigns**:
participants **burn** specific FA2 tokens to **redeem** others reserved for
that campaign. The artist configures burn requirements and rewards, then
shares a campaign link. The loop is scoped per campaign — not a global swap
pool.

One line: a tool for artists to run burn / redeem campaigns on Tezos.

## How the product surfaces

| Surface | Role |
|---------|------|
| `/` | Landing / attract (campaign interface shell) |
| `/create` (+ `/create/preview`) | Wizard to build a campaign and submit to the Factory |
| `/burn/[campaign_id]` | Participant burn/redeem page for one campaign |
| `/campaigns` | Creator history, close / withdraw |
| `/admin` | Platform fee, wallets, recovery, overview |

On-chain, a **Factory** contract owns campaigns by `campaign_id`
(`create_and_deposit`, burn, redeem, get_campaign / get_redeem_credits).

## Stack

Next.js 14 · React 18 · TypeScript · Tailwind · Framer Motion · Taquito.
Testnet target: **Shadownet** (Ghostnet deprecated). Objkt collections feed
the wizard. Deployed app path historically includes Vercel + Temple wallet
connect (desktop-first; mobile connect verified on selected RPCs).

## Why this note exists

Empty commits wake the relay but give Hermes nothing to ground an X draft
on. This file is intentional project essence — purpose, surfaces, and
campaign-local burn/redeem — so a push has a readable patch.

## Related

- Root [README.md](../../README.md)
- Narrative voice anchor (vault): `hermes-project/content-creator/x/x-context-burn-to-redeem-tezos.md`
- Docs index: [../README.md](../README.md)
