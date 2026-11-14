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

### Safe local RSVP UI preview

Opening the base URL without a private invitation intentionally hides the RSVP form.
Local hosting still uses the configured backend: **do not submit a real invitation for UI testing**.

For a fictional household with in-memory saves, stop the existing local server first, then run from the repository root in PowerShell:

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project src/WeddingInvitation -c Debug --urls http://localhost:5080 --no-launch-profile
```

Open **http://localhost:5080/?rsvpPreview=1**, then follow the normal invitation flow through details to **Continue to RSVP**. No private invitation ID is needed; there is no separate RSVP route.

- Before testing, confirm the **Local RSVP preview — fictional household** banner and **Simulate RSVP (preview only)** button are visible. If absent, do not submit; check the build, environment and URL, then refresh.
- Try Attending, change the guest count, switch to Not attending, and switch back. Family name stays visible; the guest count appears only for Attending.
- Simulated saves and reloads stay in component memory; refreshing resets the fictional household. No RSVP lookup or submission reaches the backend in preview mode. Other page assets still load normally.
- Preview uses a deadline seven days ahead, without changing the configured wedding deadline.
- Preview requires all three: a **Debug** build, **Development** environment, and a **loopback** URL, plus the explicit `rsvpPreview=1` query parameter. Release builds always reject preview. This is a UI fixture, not a substitute for backend authorization tests.
- No live configuration or production invitation validation is changed. Removing the preview flag and refreshing restores normal invitation handling.

Run the C# checks in both Debug and Release to cover preview behavior and release exclusion:

```powershell
dotnet run --project tests/WeddingInvitation.Checks -c Debug
dotnet run --project tests/WeddingInvitation.Checks -c Release
```
