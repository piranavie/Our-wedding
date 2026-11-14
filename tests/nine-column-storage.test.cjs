const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const source = fs.readFileSync(path.join(__dirname, '../google-apps-script/v2/Code.gs'), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const id = 'a'.repeat(32), other = 'b'.repeat(32);
function fixture() {
    const context = vm.createContext({ console: { log() {} } });
    vm.runInContext(source + '\nglobalThis.api = { SheetRepository, InvitationApplication, WEDDING_SCHEMA, G, prepareInvitationLinks, simplifyWeddingSpreadsheet, setupNewWeddingSpreadsheet };', context);
    const { WEDDING_SCHEMA: schema, G } = context.api;
    const sheets = {};
    const faults = { projection: false, note: false };
    function sheet(name, headers) {
        const data = [clone(headers)];
        const notes = [];
        const tab = { data, notes, getName: () => name, getSheetId: () => name,
            setName(value) { delete sheets[name]; name = value; sheets[name] = tab; return tab; },
            getLastRow: () => data.length, getLastColumn: () => Math.max(...data.map(row => row.length)),
            getDataRange() { return this.getRange(1, 1, data.length, this.getLastColumn()); },
            getRange(r, c, n = 1, w = 1) {
                const range = {
                    getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => data[r - 1 + i]?.[c - 1 + j] ?? '')),
                    getDisplayValues() { return this.getValues().map(row => row.map(String)); },
                    getFormulas: () => Array.from({ length: n }, () => Array(w).fill('')),
                    getNote: () => notes[r - 1]?.[c - 1] ?? '',
                    getNotes: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => notes[r - 1 + i]?.[c - 1 + j] ?? '')),
                    setNote(value) { return this.setNotes([[value]]); },
                    setNotes(rows) {
                        if (faults.note) { faults.note = false; throw new Error('note failed'); }
                        rows.forEach((row, i) => { notes[r - 1 + i] ??= []; row.forEach((value, j) => notes[r - 1 + i][c - 1 + j] = value); }); return range;
                    },
                    getValue: () => data[r - 1]?.[c - 1] ?? '',
                    setValue(value) { return this.setValues([[value]]); },
                    setValues(rows) {
                        if (name === schema.guests && faults.projection && c === 7) { faults.projection = false; throw new Error('projection failed'); }
                        rows.forEach((row, i) => { data[r - 1 + i] ??= []; row.forEach((v, j) => data[r - 1 + i][c - 1 + j] = clone(v)); }); return range;
                    },
                    createTextFinder(text) {
                        const matches = () => data.slice(r - 1, r - 1 + n).flatMap((row, i) => row[c - 1] === text ? [{ getRow: () => r + i }] : []);
                        return { matchEntireCell: () => ({ findAll: matches, findNext: () => matches()[0] }) };
                    }
                }; return range;
            }
        };
        sheets[name] = tab; return tab;
    }
    const guests = sheet(schema.guests, schema.guestHeaders);
    sheet(schema.dashboard, ['Dashboard']);
    guests.data.push(['Bride', 'Relative', 'Example', id, 'Sent', 'https://example.test/#invite=' + id, 'Pending', 2, 0]);
    const record = Array(17).fill('');
    Object.assign(record, { [G.id]: id, [G.side]: 'Bride', [G.family]: 'Example', [G.expected]: 2, [G.status]: 'Pending', [G.count]: 0, [G.sent]: 'Sent', [G.updated]: '2027-01-01T00:00:00.000Z', [G.members]: '[]' });
    guests.getRange(2, 4).setNote(JSON.stringify({ values: record, requests: [] }));
    const backups = [], deleted = [];
    const workbook = { getSheetByName: name => sheets[name], getSheets: () => Object.values(sheets),
        getId: () => 'working', getName: () => 'Wedding', getUrl: () => 'working-url',
        deleteSheet(tab) { deleted.push(tab.getName()); delete sheets[tab.getName()]; },
        copy() {
            const snapshots = this.getSheets().map(tab => {
                const range = tab.getDataRange();
                const values = clone(range.getValues()), notes = clone(range.getNotes()), formulas = clone(range.getFormulas());
                return { getDataRange: () => ({ getValues: () => values, getNotes: () => notes, getFormulas: () => formulas }) };
            });
            const backup = { getId: () => 'backup', getUrl: () => 'backup-url', getSheets: () => snapshots };
            backups.push(backup); return backup;
        } };
    context.SpreadsheetApp = { flush() {} };
    const repository = new context.api.SheetRepository(workbook);
    const settings = { closesAt: '2027-08-09T00:00:00Z', maxAttending: 30, maxMembers: 30, siteUrl: 'https://example.test/', coupleNames: 'Example', deadlineLabel: 'August 8', sharing: { whatsAppUrl: 'https://wa.me/', messageTemplate: '{family} {url}' } };
    const app = new context.api.InvitationApplication(repository, settings, () => new Date('2027-07-01T00:00:00Z'), value => createHash('sha256').update(value).digest('hex'));
    const request = { invitationId: id, familyName: 'Updated', primaryContactName: 'Contact', status: 'Accepted', attendingCount: 2, members: ['One', 'Two'], requestId: 'c'.repeat(32), expectedVersion: record[G.updated] };
    context.loadWeddingSettings = () => settings;
    context.openWeddingWorkbook = () => workbook;
    context.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
    context.Utilities = { getUuid: () => other };
    const props = new Map();
    context.PropertiesService = { getScriptProperties: () => ({ getProperty: key => props.get(key), setProperty: (key, value) => props.set(key, value) }) };
    const stored = () => JSON.parse(guests.getRange(2, 4).getNote());
    return { context, app, request, repository, guests, faults, G, schema, stored, sheet, workbook, props, backups, deleted };
}

test('Guest List headers exactly match the nine requested columns', () => {
    const f = fixture();
    assert.deepEqual(clone(f.schema.guestHeaders), ['Family side','Relationship type','Family Name','Invite ID','Invitation Status','Invitation URL','RSVP Response','Epected attendance','RSVP No of People']);
});

test('family-only requests preserve legacy names and allow a lower attending count', () => {
    const f = fixture();
    const saved = f.app.save(f.request);
    const request = { invitationId: id, familyName: 'Family Only', status: 'Accepted', attendingCount: 1,
        requestId: 'd'.repeat(32), expectedVersion: saved.household.lastUpdated };
    const result = f.app.save(request);
    assert.equal(result.household.familyName, 'Family Only');
    assert.equal(result.household.attendingCount, 1);
    assert.equal(result.household.primaryContactName, 'Contact');
    assert.deepEqual(clone(result.household.members), ['One', 'Two']);
    assert.equal(f.guests.data[1].length, 9);
    assert.equal(f.guests.data[1][4], 'Sent');
    f.app.save(request);
    assert.equal(f.stored().requests.length, 2);
});

test('minimal request retries repair a partial projection and support declining', () => {
    const f = fixture();
    const { primaryContactName, members, ...minimal } = f.request;
    f.faults.projection = true;
    assert.throws(() => f.app.save(minimal), /projection failed/);
    const saved = f.app.save(minimal);
    assert.equal(saved.household.status, 'Accepted');
    f.app.save({ ...minimal, status: 'Declined', attendingCount: 0, requestId: 'e'.repeat(32), expectedVersion: saved.household.lastUpdated });
    assert.equal(f.guests.data[1][6], 'Declined');
    assert.equal(f.guests.data[1][8], 0);
});

test('old 17-column storage fails schema validation instead of misreading data', () => {
    const f = fixture();
    f.guests.data[0] = clone(f.schema.recordHeaders);
    assert.throws(() => new f.context.api.SheetRepository(f.workbook), /Unexpected schema/);
});

test('decline updates RSVP only, and manual expected counts survive response repair', () => {
    const f = fixture();
    f.guests.data[1][7] = 5;
    f.guests.data[1][4] = 'Not sent';
    f.app.save({ ...f.request, status: 'Declined', attendingCount: 0 });
    assert.equal(f.guests.data[1][6], 'Declined');
    assert.equal(f.guests.data[1][8], 0);
    assert.equal(f.guests.data[1][4], 'Not sent');
    assert.equal(f.guests.data[1][7], 5);
});

test('save stores contact/members privately and preserves manual delivery/expected fields', () => {
    const f = fixture(); f.app.save(f.request);
    assert.deepEqual(f.guests.data[1], ['Bride','Relative','Updated',id,'Sent','https://example.test/#invite=' + id,'Accepted',2,2]);
    assert.equal(f.guests.data[1].length, 9);
    assert.equal(f.stored().values[f.G.contact], 'Contact');
    assert.deepEqual(clone(f.app.lookup(id).household.members), ['One','Two']);
});

test('sorting complete rows moves Invite ID notes with the invitation', () => {
    const f = fixture();
    f.guests.data.push(['Groom','Friend','Other','','Not sent','','Pending',1,0]);
    f.context.api.prepareInvitationLinks();
    [f.guests.data[1], f.guests.data[2]] = [f.guests.data[2], f.guests.data[1]];
    [f.guests.notes[1], f.guests.notes[2]] = [f.guests.notes[2], f.guests.notes[1]];
    assert.equal(f.app.lookup(id).household.familyName, 'Example');
    f.app.save(f.request);
    assert.equal(f.guests.data[1][2], 'Other');
    assert.equal(f.guests.data[2][2], 'Updated');
});

test('interrupted visible projection is repaired on retry without duplicate audit or sent changes', () => {
    const f = fixture(); f.faults.projection = true;
    assert.throws(() => f.app.save(f.request), /projection failed/);
    assert.equal(f.guests.data[1][6], 'Pending');
    assert.equal(f.app.save(f.request).household.status, 'Accepted');
    assert.equal(f.guests.data[1][6], 'Accepted');
    assert.equal(f.guests.data[1][4], 'Sent');
    f.app.save(f.request);
    assert.equal(f.stored().requests.length, 1);
});

test('note failure leaves visible response unchanged and can retry', () => {
    const f = fixture(); f.faults.note = true;
    assert.throws(() => f.app.save(f.request), /note failed/);
    assert.equal(f.guests.data[1][2], 'Example');
    assert.equal(f.app.save(f.request).household.status, 'Accepted');
});

test('response and retry history commit together; stale edits still conflict', () => {
    const f = fixture();
    f.app.save(f.request);
    assert.equal(f.stored().requests.length, 1);
    assert.throws(() => f.app.save({ ...f.request, requestId: 'd'.repeat(32) }), error => error.code === 'CONFLICT');
});

test('missing/mismatched notes fail safely; unprepared URLs cannot look up', () => {
    const f = fixture(); f.guests.data[1][5] = '';
    assert.throws(() => f.app.lookup(id), error => error.code === 'NOT_FOUND');
    f.guests.data[1][5] = 'prepared';
    const stored = f.stored(); stored.values[f.G.id] = other;
    f.guests.getRange(2, 4).setNote(JSON.stringify(stored));
    assert.throws(() => f.app.lookup(id), /Invalid Invite ID note/);
    f.guests.getRange(2, 4).setNote('');
    assert.throws(() => f.app.lookup(id), /Missing Invite ID note/);
});

test('link preparation preserves sent status and committed replies', () => {
    const f = fixture(); f.app.save(f.request);
    f.context.api.prepareInvitationLinks();
    assert.equal(f.guests.data[1][4], 'Sent');
    assert.equal(f.guests.data[1][6], 'Accepted');
    assert.equal(f.guests.data[1][3], id);
    assert.equal(f.app.lookup(id).household.primaryContactName, 'Contact');
});

test('new manual rows prepare with notes and Not sent; invalid counts block preparation', () => {
    const f = fixture(); f.guests.data.push(['Groom','Friend','New','','','','Pending','',0]);
    assert.throws(() => f.context.api.prepareInvitationLinks(), /Count/);
    assert.equal(f.guests.data[2][3], '');
    f.guests.data[2][7] = 1;
    f.context.api.prepareInvitationLinks();
    assert.equal(f.guests.data[2][3], other);
    assert.equal(f.guests.data[2][4], 'Not sent');
    assert.equal(f.app.lookup(other).household.expectedFamilyCount, 1);
});

test('new setup creates exactly Dashboard and Guest List', () => {
    const f = fixture();
    f.workbook.getSheets().forEach(tab => f.workbook.deleteSheet(tab));
    f.sheet('Sheet1', []);
    f.workbook.insertSheet = name => f.sheet(name, []);
    f.workbook.setSpreadsheetTimeZone = f.workbook.setSpreadsheetLocale = () => {};
    f.context.SpreadsheetApp.create = () => f.workbook;
    f.context.syncConfigurationFromWebsite = () => ({ coupleNames: 'Example' });
    f.context.configureGuestSheet = tab => tab.getRange(1, 1).setValues([clone(f.schema.guestHeaders)]);
    f.context.createDashboard = () => {};
    assert.equal(f.context.api.setupNewWeddingSpreadsheet(), 'working-url');
    assert.deepEqual(f.workbook.getSheets().map(tab => tab.getName()), ['Dashboard', 'Guest List']);
    assert.equal(f.props.get('SPREADSHEET_ID'), 'working');
});

test('oversized note fails before changing response or discarding retry history', () => {
    const f = fixture();
    const stored = f.stored();
    stored.requests = Array.from({ length: 450 }, (_, index) => [index.toString(16).padStart(32, '0'), 'f'.repeat(64)]);
    const original = JSON.stringify(stored);
    f.guests.getRange(2, 4).setNote(original);
    assert.throws(() => f.app.save(f.request), /note is full/);
    assert.equal(f.guests.getRange(2, 4).getNote(), original);
    assert.equal(f.guests.data[1][6], 'Pending');
});

function legacyFixture() {
    const f = fixture();
    f.app.save(f.request);
    const saved = f.stored();
    f.guests.getRange(2, 4).setNote('');
    f.workbook.getSheetByName('Dashboard').setName('OUR WEDDING | RSVP DASHBOARD');
    f.sheet(f.schema.technical, f.schema.technicalHeaders).data.push([id, JSON.stringify(saved.values)]);
    f.sheet(f.schema.audit, f.schema.auditHeaders).data.push(['', 'Updated', '', 'Yes', 2, f.request.requestId, id, '', '', saved.requests[0][1]]);
    return f;
}

test('migration preserves credentials, replies and retry hashes in exactly two tabs', () => {
    const f = legacyFixture();
    f.context.api.simplifyWeddingSpreadsheet();
    assert.equal(f.backups.length, 1);
    assert.equal(f.backups[0].getSheets().length, 4);
    assert.deepEqual(f.workbook.getSheets().map(tab => tab.getName()).sort(), ['Dashboard', 'Guest List']);
    assert.equal(f.guests.data[1][3], id);
    assert.equal(f.guests.data[1][4], 'Sent');
    assert.equal(f.app.save(f.request).household.status, 'Accepted');
    assert.equal(f.stored().requests.length, 1);
    assert.equal(JSON.parse(f.props.get('TWO_TAB_MIGRATION')).state, 'completed');
    f.context.api.simplifyWeddingSpreadsheet();
    assert.equal(f.backups.length, 1);
});

test('migration refuses unknown tabs without copying or deleting anything', () => {
    const f = legacyFixture(); f.sheet('Personal budget', ['Do not delete']);
    assert.throws(() => f.context.api.simplifyWeddingSpreadsheet(), /unrelated tabs/);
    assert.equal(f.deleted.length, 0);
    assert.equal(f.backups.length, 0);
});

test('migration preserves old tabs and backup if note write fails', () => {
    const f = legacyFixture(); f.faults.note = true;
    assert.throws(() => f.context.api.simplifyWeddingSpreadsheet(), /note failed/);
    assert.equal(f.deleted.length, 0);
    assert.equal(f.backups.length, 1);
    assert.equal(JSON.parse(f.props.get('TWO_TAB_MIGRATION')).state, 'migrating');
    assert.throws(() => f.context.api.simplifyWeddingSpreadsheet(), /unfinished two-tab migration/);
});

test('migration refuses missing and orphan household records', () => {
    const missing = legacyFixture(); missing.workbook.getSheetByName(missing.schema.technical).data.length = 1;
    assert.throws(() => missing.context.api.simplifyWeddingSpreadsheet(), /Orphan RSVP history/);
    const orphan = legacyFixture(); orphan.guests.data.length = 1;
    assert.throws(() => orphan.context.api.simplifyWeddingSpreadsheet(), /Orphan technical records/);
    assert.equal(missing.backups.length + orphan.backups.length, 0);
});
