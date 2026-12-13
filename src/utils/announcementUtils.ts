import type {
  AnnouncementCategory,
  AnnouncementPriority,
  BlockProfile,
  CoopAnnouncement,
} from '../types/agronomy';
import { getLocalIsoDate, isValidIsoDate } from './formHelpers';

export const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  pupuk_subsidi: 'Pembagian Pupuk Subsidi',
  penyuluhan: 'Jadwal Penyuluhan',
  iuran_kas: 'Pengingat Iuran Kas',
  umum: 'Pengumuman Kelompok',
};

export interface AnnouncementDraftInput {
  title: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  event_date: string;
  location: string;
  target_group: string;
  body: string;
  is_active: boolean;
}

export function validateAnnouncementInput(input: AnnouncementDraftInput): {
  ok: boolean;
  error?: string;
  cleaned?: {
    title: string;
    category: AnnouncementCategory;
    priority: AnnouncementPriority;
    event_date: string | null;
    location: string | null;
    target_group: string;
    body: string;
    is_active: boolean;
  };
} {
  const title = input.title.trim().slice(0, 160);
  if (!title) {
    return { ok: false, error: 'Judul pengumuman atau jadwal wajib diisi.' };
  }
  const body = input.body.trim().slice(0, 1200);
  if (!body) {
    return { ok: false, error: 'Isi pesan pengumuman atau rincian jadwal wajib diisi.' };
  }

  const rawDate = input.event_date.trim();
  let eventDate: string | null = null;
  if (rawDate) {
    if (!isValidIsoDate(rawDate)) {
      return {
        ok: false,
        error: 'Tanggal kegiatan tidak valid. Kosongkan jika pengumuman bersifat umum tanpa jadwal tanggal.',
      };
    }
    eventDate = rawDate;
  }

  const location = input.location.trim().slice(0, 160) || null;
  const rawTarget = input.target_group.trim().slice(0, 64);
  const targetGroup = rawTarget ? rawTarget : 'ALL';

  return {
    ok: true,
    cleaned: {
      title,
      category: input.category,
      priority: input.priority,
      event_date: eventDate,
      location,
      target_group: targetGroup,
      body,
      is_active: Boolean(input.is_active),
    },
  };
}

export function matchesMemberBlockTarget(
  announcement: Pick<CoopAnnouncement, 'target_group'>,
  block?: Pick<BlockProfile, 'farmer_group_code' | 'village_name'> | null
): boolean {
  const target = (announcement.target_group ?? 'ALL').trim();
  if (!target || target.toUpperCase() === 'ALL') {
    return true;
  }
  if (!block) return false;
  const targetLower = target.toLowerCase();
  return (
    block.farmer_group_code.trim().toLowerCase() === targetLower ||
    block.village_name.trim().toLowerCase() === targetLower
  );
}

export function filterActiveAnnouncementsForMember(
  announcements: CoopAnnouncement[],
  block?: Pick<BlockProfile, 'farmer_group_code' | 'village_name'> | null,
  todayIso: string = getLocalIsoDate()
): CoopAnnouncement[] {
  return announcements
    .filter((a) => a.is_active && matchesMemberBlockTarget(a, block))
    .sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority === 'penting' ? -1 : 1;
      }
      const aUpcoming = Boolean(a.event_date && a.event_date >= todayIso);
      const bUpcoming = Boolean(b.event_date && b.event_date >= todayIso);
      if (aUpcoming !== bUpcoming) {
        return aUpcoming ? -1 : 1;
      }
      if (aUpcoming && bUpcoming && a.event_date && b.event_date && a.event_date !== b.event_date) {
        return a.event_date.localeCompare(b.event_date);
      }
      return b.created_at.localeCompare(a.created_at);
    });
}

export function sortAnnouncementsForAdmin(announcements: CoopAnnouncement[]): CoopAnnouncement[] {
  return [...announcements].sort((a, b) => {
    if (a.is_active !== b.is_active) {
      return a.is_active ? -1 : 1;
    }
    if (a.priority !== b.priority) {
      return a.priority === 'penting' ? -1 : 1;
    }
    if (a.created_at !== b.created_at) {
      return b.created_at.localeCompare(a.created_at);
    }
    return b.id.localeCompare(a.id);
  });
}

export function formatIndonesianShortDate(isoDate?: string | null): string {
  if (!isoDate || !isValidIsoDate(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
