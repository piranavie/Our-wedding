# Wedding Invitation

A .NET 10 invitation website with Google Apps Script RSVP storage. The private working spreadsheet has **only two tabs**:

- **Dashboard** — automatic RSVP totals.
- **Guest List** — one row per household, with nine columns.

No extra settings, RSVP, technical or backup tabs are created. Save/retry metadata is kept in Guest List cell notes. Invitations are sent manually.

## Set it up

Follow **[the setup checklist](docs/START-HERE.md)** from publishing the website to sharing guest links.

For a new setup, add this value in Apps Script → **Project Settings → Script properties**:

| Property | Value to enter |
| --- | --- |
| `SITE_URL` | `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/` — replace with your published website URL, including the final `/` |

Run `setupNewWeddingSpreadsheet` once. It creates the two tabs and automatically saves `SPREADSHEET_ID` and `APP_SETTINGS_JSON`; do not type those values yourself.

After deploying Apps Script, put its URL `https://script.google.com/macros/s/YOUR-DEPLOYMENT-ID/exec` into `apiEndpoint` in [config.json](src/WeddingInvitation/wwwroot/config.json), replacing the placeholder with the real deployment URL. Publish the website again.

**Already have a spreadsheet?** Use [the existing-workbook instructions](docs/SETUP.md#existing-spreadsheet) instead of running new setup. Do not delete old storage tabs or clear Script Properties manually.

## Daily use

1. Add each household's side, relationship, family name and expected attendance in Guest List.
2. Run `prepareInvitationLinks` in Apps Script.
3. Send each household its own **Invitation URL** from column F.
4. Set **Invitation Status** to **Sent** after sending. Guest replies and Dashboard totals update automatically.

See [column help](docs/SPREADSHEET.md) and [setup help](docs/SETUP.md). Keep the spreadsheet, backups and guest links private. Never edit Invite IDs or their cell notes.

## Development and tests

- Edit invitation text, dates and limits in `src/WeddingInvitation/wwwroot/config.json`.
- Run locally: `dotnet run --project src/WeddingInvitation --urls http://localhost:5080`.
- Backend files: `google-apps-script/v2/Code.gs` and `appsscript.json`.
- Node checks: `node --test tests/*.test.cjs` (Node 22+, no npm install).
- C# checks: `dotnet run --project tests/WeddingInvitation.Checks -c Release`.
- Build: `dotnet build src/WeddingInvitation/WeddingInvitation.csproj -c Release`.

Tests do not access live spreadsheets or send messages.
