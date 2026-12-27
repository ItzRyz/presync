import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeDues, duesLabel, duesMonthLabel, monthsBetween } from './dues';

const charges = ['2026-12', '2026-10', '2026-11', '2027-01'].map((month) => ({ month, amount: 10_000 }));
const dues = (paid: number, joined = '2026-10') => computeDues(charges, joined, paid, '2026-12');

test('uang menutup bulan tertua dulu', () => {
    const status = dues(15_000);
    assert.deepEqual(status.months.map((m) => m.paid), [10_000, 5_000, 0, 0]);
    assert.deepEqual(status.arrears.map((m) => m.month), ['2026-11']);
    assert.equal(status.owed, 15_000);
    assert.equal(status.state, 'PARTIAL');
    assert.equal(duesMonthLabel(status.months[1]), 'Kurang Rp 5.000');
});

test('lunas, bayar di muka, dan belum bayar', () => {
    assert.equal(dues(30_000).state, 'PAID');
    const ahead = dues(45_000);
    assert.deepEqual([ahead.owed, ahead.prepaid, ahead.months[3].paid], [0, 15_000, 10_000]);
    assert.equal(dues(20_000).state, 'UNPAID');
    assert.equal(duesLabel('UNPAID', dues(0).owed), 'Belum bayar · Rp 30.000');
});

test('hanya ditagih sejak bulan bergabung, dan bulan tanpa tarif dilewati', () => {
    assert.equal(dues(0, '2026-12').owed, 10_000);
    assert.equal(dues(0, '2027-01').state, 'NOT_BILLED');
    assert.equal(computeDues([], '2026-10', 5_000, '2026-12').prepaid, 5_000);
    assert.equal(computeDues(charges.slice(1, 2), '2026-10', 0, '2026-12').current, null);
});

test('bulan semester melewati pergantian tahun', () => {
    assert.deepEqual(monthsBetween('2026-11-15', '2027-01-31'), ['2026-11', '2026-12', '2027-01']);
});
