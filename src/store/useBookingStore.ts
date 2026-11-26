import { create } from 'zustand';
import type { Appointment, AudiologistDetail, AudiologistSummary } from '@/api/types';

export interface FindFilters {
  regionId?: string;
  regionName?: string;
  serviceId?: string;
  serviceName?: string;
  availability?: 'today' | 'tomorrow' | 'week' | '';
  insurance?: string;
  language?: 'en' | 'sw' | '';
  gender?: 'female' | 'male' | '';
  q?: string;
}

export interface BookingDraft {
  audiologistId: string;
  audiologist: AudiologistDetail | AudiologistSummary | null;
  date: string;
  startAt: string;
  serviceId: string;
  serviceName: string;
  bookedForType: 'self' | 'child' | 'other';
  bookedForName: string;
  bookedForAge: string;
  note: string;
  remindersEnabled: boolean;
  rescheduleAppointmentId: string | null;
  lastConfirmed: Appointment | null;
}

interface BookingStore {
  filters: FindFilters;
  draft: BookingDraft;
  setFilters: (patch: Partial<FindFilters>) => void;
  resetFilters: () => void;
  startBooking: (
    aud: AudiologistDetail | AudiologistSummary,
    opts?: { startAt?: string; date?: string; serviceId?: string; serviceName?: string; rescheduleAppointmentId?: string | null },
  ) => void;
  updateDraft: (patch: Partial<BookingDraft>) => void;
  setLastConfirmed: (appt: Appointment) => void;
}

const emptyDraft: BookingDraft = {
  audiologistId: '',
  audiologist: null,
  date: '',
  startAt: '',
  serviceId: '',
  serviceName: '',
  bookedForType: 'self',
  bookedForName: '',
  bookedForAge: '',
  note: '',
  remindersEnabled: true,
  rescheduleAppointmentId: null,
  lastConfirmed: null,
};

export const useBookingStore = create<BookingStore>((set, get) => ({
  filters: {},
  draft: emptyDraft,

  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
  resetFilters: () => set({ filters: {} }),

  startBooking: (aud, opts) => {
    const f = get().filters;
    const defaultService =
      (opts?.serviceId && aud.services.find((s) => s.id === opts.serviceId)) ||
      (f.serviceId && aud.services.find((s) => s.id === f.serviceId)) ||
      aud.services[0];

    set({
      draft: {
        ...emptyDraft,
        audiologistId: aud.id,
        audiologist: aud,
        date: opts?.date ?? '',
        startAt: opts?.startAt ?? '',
        serviceId: opts?.serviceId ?? defaultService?.id ?? '',
        serviceName: opts?.serviceName ?? defaultService?.name ?? '',
        rescheduleAppointmentId: opts?.rescheduleAppointmentId ?? null,
      },
    });
  },

  updateDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  setLastConfirmed: (appt) => set((s) => ({ draft: { ...s.draft, lastConfirmed: appt } })),
}));
