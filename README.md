# Koru

Koru tracks income, expenses, shares and net worth in AUD and NZD. The signed-out page shows sample figures. After sign-in, **Overview** reads your own records. The redesign keeps existing accounts, imports, portfolio positions and review history. No data conversion is required.

## Run locally

```sh
pnpm install
cp .env.local.example .env.local
pnpm dev
```

Keep existing `.env.local` values when resuming an installed app. Configure WorkOS AuthKit and Convex using the [Convex AuthKit instructions](https://docs.convex.dev/auth/authkit/). Use `http://localhost:3010/callback` for the redirect URI and port 3010 for the app homepage and permitted origins. Vite uses a strict port to keep these settings aligned.

## Track your finances

1. In **More → Setup guide**, choose your reporting currency and time zone.
2. In **Overview**, select **Add transaction**. Choose income or expense and enter a positive amount. You can create your first account here. To load a bank export, use **Import**. ANZ NZ and CommBank Australia exports work without a bank connection.
3. In **More → Accounts**, record each bank balance on its statement date. In **Shares**, add the number of shares held on a date and either a unit price or the whole position value. Update the same holding for later dates. **Wealth → Assets and rates** covers other assets, retirement savings and debt.
4. In **Overview**, choose the ending month and 3, 6 or 12 months of history. **Spending** breaks down each category across a year. Refresh exchange rates there for the selected month and the three preceding months.

Cash flow uses posted transactions. Refunds reduce spending. Confirmed transfers, investment contributions and debt principal stay outside spending. Net worth uses the latest dated balances and valuations available at each cutoff, adjusted for ownership and debt. Entering a transaction never changes a statement balance. Investment CSV activity stays separate from dated valuations to avoid counting a holding twice.

The current month ends today in your reporting time zone. Earlier months end on their last day. A missing conversion rate or valuation can make a total partial. Amber points mark partial wealth totals. Check the oldest valuation date before interpreting a flat line. The annual cash flow view reads up to 6,000 transactions and flags incomplete records. The detailed monthly report reads up to 2,000 per period.

## Update records with an agent

For receipts and pay records, open **AI updates → Prepare an update**. Choose the account and select **Copy instructions**. Give those instructions to your agent with the source records. The instructions include account and category names and IDs, currency and a fresh proposal key. They omit balances and transaction history. Paste the returned JSON into **Preview a proposal** or upload its file. Check for overlap with bank imports before applying.

An agent can use the same JSON for the MCP tool `stage_cash_entries`. Replace the account ID with one from the copied instructions or `get_review_context`.

```json
{
  "clientKey": "receipts-2026-10-20-01",
  "title": "October groceries",
  "reason": "Receipt dated 20 October",
  "entries": [
    {
      "sourceId": "receipt:shop:31842",
      "accountId": "ACCOUNT_ID",
      "postedDate": "2026-10-20",
      "amountMinor": "-3850",
      "description": "Groceries"
    }
  ]
}
```

Use signed cents as strings. An expense of 38.50 is `"-3850"`. Income of 38.50 is `"3850"`. Reuse the same client key and payload for a retry. Each source ID identifies one occurrence and stays reserved after undo. Duplicate protection by source ID cannot catch a purchase recorded under a different ID.

For share statements, prices or corrections, expand **Shares, pricing and transaction reviews** and download a review bundle. Choose **Portfolio and fund holdings** for a task that needs no transaction pages. Use the bundle's proposal example and current record revisions. A mixed job can include a `newTransactions` group with `entries` and `reason`. A connected agent uses `stage_updates` and `preview_updates` for this workflow.

**Review and undo** shows staged changes, conflicts and receipts. Applying a job checks the records again. Undo can be blocked by later changes or linked bank records. Use **Source files** to retain evidence. Saving a source alone never records a purchase.

Jobs are atomic and bounded to 50 groups, 100 edits and 150 KB of proposal JSON. Split larger tasks. Ledger exports read successive pages, so finish pending imports before downloading a bundle.

## Import a former Simplicity fund

Prepare each fund separately when your member number spans multiple funds. Use a stable instrument identity and the fund name shown in the statement:

```sh
python3 scripts/prepare-fund-import.py old-export.csv temp/growth-history.csv \
  --instrument simplicity:growth --fund-name 'Simplicity Growth KiwiSaver'
```

Upload the prepared CSV in **Shares → Imports**, review the fund name and row counts, then commit. The script preserves every provider field and adds `InstrumentCode` and `FundName`. Its receipt records file hashes, dates and net units. Keep the original export and receipt with your evidence.

Fund-specific imports have a separate ledger identity from unlabelled exports. Reuse the same instrument for later exports of that fund. Do not relabel an already imported file to import it again. Opening KiwiSaver transfers count as opening wealth; a switch-out closes that fund's units and counts as money leaving that fund. A switch is not a withdrawal from your whole KiwiSaver account. Separate fund histories do not reconcile the transfer between funds automatically.

## Optional ANZ connection

Use an eligible Akahu personal app with **official ANZ bank-side consent for account information only**. Confirm eligibility using the [Akahu personal-app documentation](https://developers.akahu.nz/docs/personal-apps). If the official personal flow is unavailable, continue with file exports. CommBank stays file-based until an Australian provider is selected.

Set these **Convex server environment variables** in the intended deployment dashboard:

| Variable                       | Value                                                              |
| ------------------------------ | ------------------------------------------------------------------ |
| `AKAHU_APP_TOKEN`              | Personal app token                                                 |
| `AKAHU_USER_TOKEN`             | Personal user token for the authorized accounts                    |
| `AKAHU_OWNER_TOKEN_IDENTIFIER` | Existing Koru profile's `tokenIdentifier`, from the profiles table |

Do not put these tokens in `VITE_` variables, a review bundle, or ChatGPT. In **AI updates → Connections**, confirm eligibility and read-only consent, enable Akahu, sync, map discovered ANZ accounts to existing accounts, then sync again. Review possible duplicates, changed amounts and missing records. Daily sync runs only for an enabled, configured owner. “Request bank refresh” requests asynchronous refresh; it does not guarantee immediately fresh data.

Disconnect in Koru to stop its jobs. Revoke the user token or bank consent in Akahu/ANZ separately. A failed sync keeps the previous data. Bank-only history currently has unknown period coverage; committed exports provide coverage evidence.

## Optional ChatGPT connection

The `/mcp` endpoint uses standard Streamable HTTP and WorkOS Connect OAuth. It offers Koru reads and proposals, plus separately granted, app-approved apply and undo. It contains no payment, withdrawal or brokerage trading tools.

1. Register the HTTPS Convex site URL ending in `/mcp` as a [WorkOS resource indicator](https://workos.com/docs/authkit/mcp). Use the same WorkOS environment as the production Koru sign-in. The `.convex.cloud` database URL cannot serve MCP.
2. Create permissions `koru.read`, `koru.propose` and `koru.apply`. Assign them to a dedicated [third-party OAuth application](https://workos.com/docs/authkit/connect/oauth) with PKCE and user consent. [WorkOS dynamic clients](https://workos.com/docs/authkit/connect/token-claims) normally receive only standard OpenID Connect scopes. Use the exact redirect URI shown by [ChatGPT](https://developers.openai.com/plugins/build/auth#redirect-url).
3. Set three variables on the Convex server. `MCP_AUTHORIZATION_SERVER_URL` is the HTTPS AuthKit issuer without a trailing slash. `MCP_RESOURCE_URL` is the exact MCP endpoint. `MCP_CLIENT_ID` is the public client ID of the ChatGPT application, distinct from the Koru sign-in client. Keep the existing sign-in credentials unchanged.
4. Deploy Convex. Verify that `/.well-known/oauth-protected-resource/mcp` returns the resource and issuer. Check the issuer’s `/.well-known/oauth-authorization-server` and signing keys. Requests to `/mcp` without credentials must return a 401 bearer challenge.
5. In **AI updates → Connections**, enable read and proposal access for your own profile. Copy the endpoint and client ID. In [ChatGPT developer mode](https://developers.openai.com/plugins/deploy/connect-chatgpt), add the server using OAuth with that predefined client. Leave the secret blank for this public PKCE client. Sign in to the same Koru account and review consent.
6. Test `get_review_context`, paginated `list_transactions` and a staged proposal. Apply and undo remain disabled until you enable them separately in Koru. Each also needs approval for the specific change.

### Personal plugin

The repository includes `plugins/koru`, with a reusable finance-updates skill and a local marketplace entry. It works with review files before OAuth is configured. To bundle the remote server after setup:

```sh
node scripts/configure-koru-plugin.mjs https://YOUR_DEPLOYMENT.convex.site/mcp
```

This writes an ignored `plugins/koru/mcp.json` containing only the public URL. Restart the ChatGPT desktop app, choose **Koru personal** in its local plugin sources, and install the package when that surface supports repo marketplaces. For web ChatGPT, register the MCP connection directly; local marketplace availability varies by client. The package has not been installed or published by this implementation. See the current [plugin packaging instructions](https://developers.openai.com/plugins/build/plugins).

## Verify changes

```sh
pnpm test
pnpm lint
pnpm format:check
pnpm build
pnpm exec convex dev --once
```

Check the configured deployment before running the last command. It deploys to the selected development environment; production deployment is separate. Tests use isolated Convex fixtures for preview/apply/undo, ownership, bank corrections, OAuth and MCP transport. They do not establish live ANZ consent or a successful ChatGPT OAuth session.

The [implementation record](docs/implementation/progress.md) tracks delivery. The [original plan](docs/improvement-plan.html) includes later optional fund-download automation, company overlap and performance reporting.
