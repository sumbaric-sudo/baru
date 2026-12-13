import test from 'node:test';
import assert from 'node:assert/strict';
import type { CoopAnnouncement } from '../types/agronomy';
import {
  filterActiveAnnouncementsForMember,
  formatIndonesianShortDate,
  sortAnnouncementsForAdmin,
  validateAnnouncementInput,
} from './announcementUtils';

test('validateAnnouncementInput enforces required fields and calendar date checks', () => {
  const missingTitle = validateAnnouncementInput({
    title: '   ',
    category: 'pupuk_subsidi',
    priority: 'normal',
    event_date: '',
    location: '',
    target_group: 'ALL',
    body: 'Isi pengumuman',
    is_active: true,
  });
  assert.equal(missingTitle.ok, false);

  const badDate = validateAnnouncementInput({
    title: 'Jadwal Pupuk',
    category: 'pupuk_subsidi',
    priority: 'penting',
    event_date: '2026-02-31',
    location: 'Gudang KUD',
    target_group: 'KT-01',
    body: 'Ambil jatah Urea',
    is_active: true,
  });
  assert.equal(badDate.ok, false);

  const valid = validateAnnouncementInput({
    title: ' Pembagian Urea Subsidi ',
    category: 'pupuk_subsidi',
    priority: 'penting',
    event_date: '2026-04-15',
    location: ' Gudang KUD ',
    target_group: '',
    body: ' Bawa KTP dan kartu tani. ',
    is_active: true,
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.cleaned?.title, 'Pembagian Urea Subsidi');
  assert.equal(valid.cleaned?.target_group, 'ALL');
  assert.equal(valid.cleaned?.location, 'Gudang KUD');
});

test('filterActiveAnnouncementsForMember filters inactive/untargeted items and ranks priority & upcoming schedule', () => {
  const items: CoopAnnouncement[] = [
    {
      id: 'ann-archived',
      title: 'Arsip',
      category: 'umum',
      priority: 'penting',
      body: 'Arsip',
      is_active: false,
      target_group: 'ALL',
      author_uid: 'admin',
      author_name: 'Admin',
      created_at: '2026-04-01',
    },
    {
      id: 'ann-other-group',
      title: 'Khusus KT-99',
      category: 'penyuluhan',
      priority: 'penting',
      body: 'Khusus KT-99',
      is_active: true,
      target_group: 'KT-99',
      author_uid: 'admin',
      author_name: 'Admin',
      created_at: '2026-04-01',
    },
    {
      id: 'ann-normal',
      title: 'Penyuluhan Hama',
      category: 'penyuluhan',
      priority: 'normal',
      event_date: '2026-04-12',
      body: 'Lapangan balai desa',
      is_active: true,
      target_group: 'ALL',
      author_uid: 'admin',
      author_name: 'Admin',
      created_at: '2026-04-02',
    },
    {
      id: 'ann-penting-late',
      title: 'Tenggat Iuran',
      category: 'iuran_kas',
      priority: 'penting',
      event_date: '2026-04-20',
      body: 'Harap lunas tanggal 10',
      is_active: true,
      target_group: 'KT-01',
      author_uid: 'admin',
      author_name: 'Admin',
      created_at: '2026-04-01',
    },
    {
      id: 'ann-penting-soon',
      title: 'Pupuk Subsidi',
      category: 'pupuk_subsidi',
      priority: 'penting',
      event_date: '2026-04-10',
      body: 'Siap diambil di KUD',
      is_active: true,
      target_group: 'ALL',
      author_uid: 'admin',
      author_name: 'Admin',
      created_at: '2026-04-01',
    },
  ];

  const visible = filterActiveAnnouncementsForMember(
    items,
    { farmer_group_code: 'KT-01', village_name: 'Sukamaju' },
    '2026-04-05'
  );
  assert.deepEqual(
    visible.map((v) => v.id),
    ['ann-penting-soon', 'ann-penting-late', 'ann-normal']
  );

  const adminSorted = sortAnnouncementsForAdmin(items);
  assert.equal(adminSorted[adminSorted.length - 1].id, 'ann-archived');
  assert.match(formatIndonesianShortDate('2026-04-10'), /2026/);
});
