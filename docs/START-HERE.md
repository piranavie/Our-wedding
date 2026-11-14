# Setup checklist

The working Google spreadsheet will contain **Dashboard** and **Guest List only**. There are no hidden storage tabs. Guests reply with their family name, accept/decline and number attending.

**Already using an Apps Script backend or an existing tracker?** Follow [Existing spreadsheet](SETUP.md#existing-spreadsheet) first. Do not run new setup or delete old tabs to upgrade.

## 1. Publish the website

1. Edit `src/WeddingInvitation/wwwroot/config.json`: check names, venue, wedding dates and RSVP deadline. Leave `apiEndpoint` empty for the first publish.
2. Push the repository to GitHub. In **Settings → Pages**, select **GitHub Actions**.
3. Push/merge your changes to `main` and wait for the deployment workflow to finish.
4. Copy the published website URL. Open that URL followed by `config.json` and check that your settings appear.

Example URL format: `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`. Replace both placeholders with your actual published address. Do not use localhost.

## 2. Add the Google Apps Script files and value

1. Create a new standalone Apps Script project using the Google account that will own the spreadsheet.
2. Replace `Code.gs` with [google-apps-script/v2/Code.gs](../google-apps-script/v2/Code.gs).
3. In **Project Settings**, enable **Show appsscript.json manifest file**. Replace that file with [appsscript.json](../google-apps-script/v2/appsscript.json).
4. In **Project Settings → Script properties → Add script property**, enter:

| Property | Value |
| --- | --- |
| `SITE_URL` | Your published HTTPS website URL, ending in `/`, e.g. `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/` |

Click **Save script properties**. Do not paste the placeholder unchanged. You do not need to edit constants in `Code.gs` or add a settings tab.

## 3. Create the two-tab spreadsheet

1. In the editor's function dropdown, select **setupNewWeddingSpreadsheet**, then click **Run**.
2. Authorize the requested Google access. Open the spreadsheet URL shown in the execution log.
3. Confirm that only **Dashboard** and **Guest List** exist.

The script automatically saves `SPREADSHEET_ID` and `APP_SETTINGS_JSON`. Leave these alone. Run setup only once.

## 4. Connect the website to Apps Script

1. Choose **Deploy → New deployment → Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**, then deploy.
3. Copy the URL ending in `/exec`. Its format is `https://script.google.com/macros/s/YOUR-DEPLOYMENT-ID/exec`.
4. Paste the actual URL into **apiEndpoint** in `src/WeddingInvitation/wwwroot/config.json`. Publish the website again.

**These are different values:** `SITE_URL` is the website address; `apiEndpoint` is the Apps Script address. Do not use `/dev` or the spreadsheet URL for either one.

## 5. Add and test a household

1. In Guest List, add a test row: **Family side** = `Groom` or `Bride`, **Relationship type** = `Friends`, **Family Name** = `Test Household`, **Epected attendance** = `2`.
2. Leave the other cells blank. Run **checkWeddingSetup**, then **prepareInvitationLinks** in Apps Script.
3. Open the generated **Invitation URL** in column F in an incognito browser.
4. Accept, change the count, then decline. Check columns G/I and Dashboard. Also test on a phone.
5. Delete the entire test household row when finished; do not clear only its Invite ID or note.

This test writes real spreadsheet data. Use a test household, not a real guest's row.

## 6. Share real invitations

Add real households in the same way and run **prepareInvitationLinks**. Send each household its own column F link privately. After sending, change column E (**Invitation Status**) to **Sent**.

The script sends no messages. Keep the workbook and backups **Restricted**. Do not edit Invite IDs, generated links or cell notes. Sort complete rows using the Guest List filter, not individual columns.

For later date/limit changes, publish `config.json`, then run **syncConfigurationFromWebsite**. For later script changes, use **Deploy → Manage deployments → Edit → New version → Deploy** to keep the same `/exec` URL.

Need help? See [setup help](SETUP.md) or [Guest List column guide](SPREADSHEET.md).
