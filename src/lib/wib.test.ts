import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wibDateKey, wibMonthKey } from './wib';

test('bulan berganti tengah malam WIB, bukan UTC', () => {
    assert.equal(wibMonthKey('2026-12-31T16:59:59Z'), '2026-12');
    assert.equal(wibMonthKey('2026-12-31T17:00:00Z'), '2027-01');
    assert.equal(wibDateKey(new Date('2026-02-28T17:00:00Z')), '2026-03-01');
});
