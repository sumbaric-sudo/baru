import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnnouncementCategory,
  AnnouncementPriority,
  CoopAnnouncement,
} from '../types/agronomy';
import {
  ANNOUNCEMENT_CATEGORY_LABELS,
  formatIndonesianShortDate,
  sortAnnouncementsForAdmin,
  validateAnnouncementInput,
} from '../utils/announcementUtils';
import { getLocalIsoDate } from '../utils/formHelpers';

interface CoopAnnouncementsAdminSectionProps {
  isFirebaseAdmin: boolean;
  currentAdminUid: string | null;
  currentAdminName: string;
  announcements: CoopAnnouncement[];
  groupOptions: string[];
  loading: boolean;
  errorMessage: string;
  onRefresh: () => void;
  onSaveAnnouncement: (item: CoopAnnouncement) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
}

export const CoopAnnouncementsAdminSection: React.FC<CoopAnnouncementsAdminSectionProps> = ({
  isFirebaseAdmin,
  currentAdminUid,
  currentAdminName,
  announcements,
  groupOptions,
  loading,
  errorMessage,
  onRefresh,
  onSaveAnnouncement,
  onDeleteAnnouncement,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('pupuk_subsidi');
  const [priority, setPriority] = useState<AnnouncementPriority>('penting');
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [targetGroup, setTargetGroup] = useState('ALL');
  const [body, setBody] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');

  const sortedList = useMemo(
    () => sortAnnouncementsForAdmin(announcements),
    [announcements]
  );

  const activeCount = useMemo(
    () => announcements.filter((a) => a.is_active).length,
    [announcements]
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('pupuk_subsidi');
    setPriority('penting');
    setEventDate('');
    setLocation('');
    setTargetGroup('ALL');
    setBody('');
    setIsActive(true);
    setFormError('');
  };

  const openCreateForm = () => {
    resetForm();
    setFeedback('');
    setActionError('');
    setShowForm(true);
  };

  const openEditForm = (item: CoopAnnouncement) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setPriority(item.priority);
    setEventDate(item.event_date || '');
    setLocation(item.location || '');
    setTargetGroup(item.target_group || 'ALL');
    setBody(item.body);
    setIsActive(item.is_active);
    setFormError('');
    setFeedback('');
    setActionError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseAdmin || !currentAdminUid) return;
    setFormError('');
    const check = validateAnnouncementInput({
      title,
      category,
      priority,
      event_date: eventDate,
      location,
      target_group: targetGroup,
      body,
      is_active: isActive,
    });
    if (!check.ok || !check.cleaned) {
      setFormError(check.error || 'Data pengumuman belum lengkap.');
      return;
    }

    const existing = editingId ? announcements.find((a) => a.id === editingId) : undefined;
    const item: CoopAnnouncement = {
      id: editingId || `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: check.cleaned.title,
      category: check.cleaned.category,
      priority: check.cleaned.priority,
      event_date: check.cleaned.event_date,
      location: check.cleaned.location,
      target_group: check.cleaned.target_group,
      body: check.cleaned.body,
      is_active: check.cleaned.is_active,
      author_uid: existing?.author_uid || currentAdminUid,
      author_name: (currentAdminName || 'Owner / Ketua Kelompok').slice(0, 120),
      created_at: existing?.created_at || getLocalIsoDate(),
    };

    setSaving(true);
    try {
      await onSaveAnnouncement(item);
      setFeedback(
        editingId
          ? `Pengumuman "${item.title}" berhasil diperbarui.`
          : `Pengumuman "${item.title}" berhasil dipublikasikan ke Beranda anggota.`
      );
      setShowForm(false);
      resetForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengumuman ke cloud.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: CoopAnnouncement) => {
    if (!isFirebaseAdmin) return;
    setMutatingId(item.id);
    setFeedback('');
    setActionError('');
    try {
      await onSaveAnnouncement({ ...item, is_active: !item.is_active });
      setFeedback(
        !item.is_active
          ? `Pengumuman "${item.title}" kembali ditampilkan di Beranda anggota.`
          : `Pengumuman "${item.title}" diarsipkan dan disembunyikan dari Beranda.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal mengubah status tampilan pengumuman.'
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (!isFirebaseAdmin) return;
    setMutatingId(id);
    setConfirmDeleteId(null);
    setFeedback('');
    setActionError('');
    try {
      await onDeleteAnnouncement(id);
      setFeedback('Pengumuman telah dihapus permanen.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menghapus pengumuman.'
      );
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {!isFirebaseAdmin && (
        <div
          role="alert"
          className="rounded-2xl border border-[#B58328]/60 bg-[#FDF6E7] p-4 flex items-start gap-3 text-xs sm:text-sm text-[#7A5512]"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="block font-extrabold">
              Akun Google Anda Bukan Admin Terdaftar
            </strong>
            <span>
              Hanya Owner/Admin atau Ketua Kelompok terdaftar yang dapat menerbitkan pengumuman &amp; jadwal ke Beranda seluruh anggota.
            </span>
          </div>
        </div>
      )}

      {/* Header Strip */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
              Papan Pengumuman &amp; Jadwal Kelompok Tani
            </h2>
            <p className="text-xs text-slate-600 tabular-nums">
              {activeCount} pengumuman aktif tampil di Beranda anggota · {announcements.length} total catatan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || !isFirebaseAdmin}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#0F172A] flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              disabled={!isFirebaseAdmin}
              onClick={openCreateForm}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Buat Pengumuman Baru</span>
            </button>
          </div>
        </div>

        {(errorMessage || actionError) && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#9B2226]"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{actionError || errorMessage}</span>
            </div>
            {actionError && (
              <button
                type="button"
                onClick={() => setActionError('')}
                aria-label="Tutup pemberitahuan galat pengumuman"
                className="p-1 rounded-lg hover:bg-red-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-[#2D6A4F]/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#1B4332]"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback('')}
              aria-label="Tutup pemberitahuan pengumuman"
              className="p-1 rounded-lg hover:bg-emerald-100"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Create / Edit Form */}
      {showForm && isFirebaseAdmin && (
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              {editingId ? 'Edit Pengumuman Kelompok Tani' : 'Tulis Pengumuman / Jadwal Baru'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              aria-label="Tutup form pengumuman"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="md:col-span-2">
              <label htmlFor="ann-title" className="block text-xs font-bold text-slate-700 mb-1">
                Judul Pengumuman / Jadwal
              </label>
              <input
                id="ann-title"
                type="text"
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Jadwal Pengambilan Pupuk Urea & KCl Subsidi Tahap 2"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ann-category" className="block text-xs font-bold text-slate-700 mb-1">
                Kategori Informasi
              </label>
              <select
                id="ann-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="pupuk_subsidi">Pembagian Pupuk Subsidi</option>
                <option value="penyuluhan">Jadwal Penyuluhan</option>
                <option value="iuran_kas">Pengingat Iuran Kas</option>
                <option value="umum">Pengumuman Kelompok</option>
              </select>
            </div>

            <div>
              <label htmlFor="ann-priority" className="block text-xs font-bold text-slate-700 mb-1">
                Tingkat Prioritas
              </label>
              <select
                id="ann-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="penting">Penting / Segera</option>
                <option value="normal">Informasi Reguler</option>
              </select>
            </div>

            <div>
              <label htmlFor="ann-event-date" className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal Kegiatan / Tenggat (opsional)
              </label>
              <input
                id="ann-event-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ann-target-group" className="block text-xs font-bold text-slate-700 mb-1">
                Sasaran Kelompok Tani
              </label>
              <select
                id="ann-target-group"
                value={targetGroup}
                onChange={(e) => setTargetGroup(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="ALL">Semua Anggota Kelompok</option>
                {groupOptions.map((g) => (
                  <option key={g} value={g}>
                    Khusus Kelompok {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ann-location" className="block text-xs font-bold text-slate-700 mb-1">
                Lokasi / Tempat Kumpul (opsional)
              </label>
              <input
                id="ann-location"
                type="text"
                maxLength={160}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Gudang KUD Sukamaju · Pukul 08.00 WIB"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ann-body" className="block text-xs font-bold text-slate-700 mb-1">
                Isi Pesan &amp; Rincian untuk Anggota
              </label>
              <textarea
                id="ann-body"
                rows={4}
                maxLength={1200}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Contoh: Harap membawa fotokopi KTP dan kartu anggota saat pengambilan alokasi pupuk subsidi atau penyuluhan lapangan."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:border-[#1B4332] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2 flex items-center gap-2.5">
              <input
                id="ann-active-toggle"
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#1B4332]"
              />
              <label htmlFor="ann-active-toggle" className="text-xs font-bold text-slate-700">
                Tampilkan langsung di halaman Beranda seluruh anggota
              </label>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-[#FDECEC] border border-[#9B2226]/50 px-3.5 py-2.5 text-xs font-semibold text-[#9B2226]"
            >
              {formError}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{editingId ? 'Simpan Perubahan' : 'Terbitkan ke Beranda Anggota'}</span>
            </button>
          </div>
        </form>
      )}

      {/* List of Announcements */}
      {loading && announcements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center text-sm text-slate-600">
          Memuat papan pengumuman...
        </div>
      ) : sortedList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Megaphone className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="text-sm font-bold text-[#0F172A]">
            Belum ada pengumuman atau jadwal kelompok tani
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Gunakan papan ini untuk menginformasikan jadwal pembagian pupuk subsidi, penyuluhan agronomi, atau pengingat tenggat iuran kas bulanan agar langsung tampil di Beranda anggota.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {sortedList.map((item) => {
            const isBusy = mutatingId === item.id;
            const dateText = formatIndonesianShortDate(item.event_date);
            const targetText =
              !item.target_group || item.target_group === 'ALL'
                ? 'Semua Kelompok'
                : `Kelompok ${item.target_group}`;

            return (
              <article
                key={item.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs space-y-3 ${
                  !item.is_active
                    ? 'border-slate-200 bg-slate-50/70 opacity-80'
                    : item.priority === 'penting'
                    ? 'border-[#B58328]/60'
                    : 'border-slate-200/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500">
                      <span
                        className={
                          item.priority === 'penting' ? 'text-[#9A3412] font-bold' : 'text-[#1B4332] font-bold'
                        }
                      >
                        {item.priority === 'penting' ? 'Penting' : 'Info Reguler'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ANNOUNCEMENT_CATEGORY_LABELS[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{targetText}</span>
                      <span aria-hidden="true">·</span>
                      <span className={item.is_active ? 'text-[#2D6A4F]' : 'text-slate-500'}>
                        {item.is_active ? 'Tampil di Beranda' : 'Diarsipkan'}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-[#0F172A]">
                      {item.title}
                    </h3>

                    {(dateText || item.location) && (
                      <div className="text-xs font-semibold text-slate-700 tabular-nums">
                        {dateText ? `Jadwal: ${dateText}` : ''}
                        {dateText && item.location ? ' · ' : ''}
                        {item.location ? `Lokasi: ${item.location}` : ''}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!isFirebaseAdmin || isBusy}
                      onClick={() => openEditForm(item)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-700 flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={!isFirebaseAdmin || isBusy}
                      onClick={() => {
                        void handleToggleActive(item);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#1B4332] flex items-center gap-1"
                    >
                      {item.is_active ? (
                        <>
                          <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Arsipkan</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Aktifkan</span>
                        </>
                      )}
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void handleConfirmDelete(item.id);
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#9B2226] text-white text-xs font-bold"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!isFirebaseAdmin || isBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Hapus pengumuman ${item.title}`}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#9B2226]/40 bg-[#FDECEC] hover:bg-red-100 disabled:opacity-50 text-[#9B2226] text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {item.body}
                </p>

                <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 tabular-nums">
                  Dikirim oleh {item.author_name} · {formatIndonesianShortDate(item.created_at) || item.created_at}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
