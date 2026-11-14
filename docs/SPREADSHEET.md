# Spreadsheet help

The working spreadsheet has exactly **Dashboard** and **Guest List**. Do not add tabs, rename them or change the Guest List headers. Settings live in Apps Script, not a spreadsheet tab.

## Dashboard

Totals update automatically from Guest List:

- Households with prepared invitation links.
- Expected people on the Groom and Bride sides.
- Pending, accepted and declined households.
- Total expected people and total attending people.

Rows without an Invitation URL are excluded. A prepared link does **not** mean the invitation was sent. Groom/Bride totals use expected counts; attending totals use accepted RSVP counts. No formulas need to be entered manually.

## Guest List

Use one row per household, not one row per person.

| Column | Header | What to enter |
| --- | --- | --- |
| A | Family side | `Groom` or `Bride` |
| B | Relationship type | Your category, e.g. `Family` or `Friends` |
| C | Family Name | Household name; guests may update it when replying |
| D | Invite ID | Leave blank for new manual rows; script generates it |
| E | Invitation Status | Script starts with `Not sent`; set `Sent` after sending |
| F | Invitation URL | Script generates it; copy this private link to the household |
| G | RSVP Response | Automatic: `Pending`, `Accepted` or `Declined` |
| H | Epected attendance | Expected household size: whole number from 1 to the configured maximum (up to 30) |
| I | RSVP No of People | Automatic: actual attending count; zero when declined |

Keep **Epected attendance** spelled exactly as shown. There are nine columns and no hidden technical columns.

### Add a household

Fill A, B, C and H on a new row. Leave other cells blank, then run **prepareInvitationLinks** in Apps Script. Existing IDs, replies and Sent statuses are preserved when preparing links again. Nothing is sent automatically.

### Protect the saved data

- Do not change existing Invite IDs or edit/delete their **cell notes**. Notes contain the saved response version, retry history and any retained legacy contact/member data; they replace the old technical/audit tabs.
- Sort complete rows with the Guest List filter so each Invite ID and its note move together. Never sort just one column.
- Change a response using the household's invitation page, not by editing G/I. An interrupted save is repaired on the next lookup/retry without changing your delivery status or expected count.
- Keep spreadsheet access **Restricted**. Cell notes are not a security boundary; anyone with spreadsheet access can read them.
- Back up with a Google spreadsheet copy, including notes. CSV exports contain only cell values and cannot restore the backend.

The working spreadsheet keeps the latest response and compact retry fingerprints, not a separate detailed RSVP log. When upgrading an older workbook, its full history is retained in a separate backup. A full note causes a clear storage error rather than silently discarding retry records.

For setup, configuration values or migration, see [START-HERE.md](START-HERE.md) and [SETUP.md](SETUP.md#existing-spreadsheet). The live app updates Google Sheets only, not downloaded Excel files.
