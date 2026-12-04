export type Lang = 'en' | 'sw';

export interface AppConfig {
  minAppVersion: string;
  maintenance: { enabled: boolean; message: string };
  supportPhone: string;
  supportWhatsapp: string;
}

export interface User {
  id: string;
  phone: string;
  name: string;
  initials: string;
  regionId: string | null;
  regionName: string | null;
  language: Lang;
  remindersEnabled: boolean;
  savedArticleIds: string[];
}

export interface Region {
  id: string;
  name: string;
  slug: string;
  audiologistCount: number;
}

export interface Service {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  forChildren: boolean;
}

export interface SlotOption {
  startAt: string;
  label: string;
}

export interface TimeSlot {
  startAt: string;
  time: string;
  label: string;
}

export interface DayAvailability {
  date: string;
  slots: number;
}

export interface AudiologistSummary {
  id: string;
  name: string;
  title: string;
  initials: string;
  photoUrl: string | null;
  yearsExperience: number;
  verified: boolean;
  languages: string[];
  gender: string;
  acceptsInsurance: string[];
  paymentNote: string;
  services: { id: string; name: string }[];
  clinic: {
    id: string;
    name: string;
    region: string;
    district: string;
  };
  nextSlot: SlotOption | null;
}

export interface AudiologistDetail extends Omit<AudiologistSummary, 'nextSlot'> {
  bio: string;
  contactPhone: string;
  slotMinutes: number;
  clinic: {
    id: string;
    name: string;
    region: string;
    district: string;
    addressLine: string;
    lat: number | null;
    lng: number | null;
    phone: string;
    whatsapp: string;
    openingHours: { label: string; hours: string }[];
  };
  nextSlots: SlotOption[];
}

export type AppointmentStatus = 'confirmed' | 'cancelled' | 'completed' | 'no_show';

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  startAt: string;
  endAt: string;
  audiologist: {
    id: string;
    name: string;
    initials: string;
    photoUrl: string | null;
    phone: string;
  };
  clinic: {
    id: string;
    name: string;
    addressLine: string;
    district: string;
    region: string;
    lat: number | null;
    lng: number | null;
    phone: string;
    whatsapp: string;
  };
  service: { id: string; name: string };
  bookedFor: { type: 'self' | 'child' | 'other'; name: string; ageYears: number | null };
  note: string;
  remindersEnabled: boolean;
  canCancel: boolean;
  cancelDeadline: string;
  cancelledBy: string | null;
  cancelReason: string | null;
  createdAt: string | null;
}

export interface Topic {
  id: string;
  slug: string;
  name: string;
  icon: string;
  articleCount: number;
}

export type ArticleTag = 'care-guide' | 'prevention' | 'devices' | 'children' | 'general';

export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  heroImageUrl: string | null;
  readMinutes: number;
  tag: ArticleTag;
  topic: { id: string; slug: string; name: string };
  publishedAt: string | null;
  isFeatured: boolean;
  language: Lang;
}

export interface TextRun {
  text: string;
  bold?: true;
  italic?: true;
  href?: string;
}

export type ArticleBlock =
  | { type: 'heading'; level: 2 | 3; runs: TextRun[] }
  | { type: 'paragraph'; runs: TextRun[] }
  | { type: 'list'; ordered: boolean; items: TextRun[][] }
  | { type: 'image'; url: string; caption: string | null }
  | { type: 'callout'; title: string | null; blocks: ArticleBlock[] }
  | { type: 'divider' };

export interface ArticleDetail extends ArticleSummary {
  blocks: ArticleBlock[];
  reviewedBy: { name: string; credential: string } | null;
  updatedAt: string | null;
}

export interface AppNotification {
  id: string;
  type: 'reminder' | 'booking_confirmed' | 'booking_cancelled' | 'article' | 'application';
  title: string;
  body: string;
  data: Record<string, string>;
  readAt: string | null;
  createdAt: string;
}

export interface ScreeningQuestion {
  id: string;
  text: string;
  category: string;
}

export interface ScreeningOption {
  label: string;
  value: 'no' | 'sometimes' | 'yes';
  score: number;
}

export interface ScreeningQuestionsData {
  disclaimer: string;
  questions: ScreeningQuestion[];
  redFlags: { id: string; text: string }[];
  options: ScreeningOption[];
}

export interface ScreeningEvaluationResult {
  id: string;
  testType?: 'questionnaire' | 'audiometry';
  totalScore: number;
  maxScore: number;
  result: 'pass' | 'refer';
  severity: 'low_risk' | 'mild_moderate' | 'significant';
  hasRedFlags: boolean;
  disclaimer: string;
  recommendations: string[];
  completedAt: string;
  canBookDirectly: boolean;
  profile?: {
    name: string;
    age: number | null;
    relation: 'self' | 'family' | 'child';
  } | null;
  audiometry?: import('@/screening/types').AudiometryData | null;
}

export interface PassportScreeningItem {
  id: string;
  testType?: 'questionnaire' | 'audiometry';
  result: 'pass' | 'refer';
  totalScore: number;
  maxScore?: number;
  severity: string;
  hasRedFlags?: boolean;
  completedAt: string;
  recommendations?: string[];
  disclaimer?: string;
  profile?: {
    name: string;
    age: number | null;
    relation: 'self' | 'family' | 'child';
  } | null;
  audiometry?: import('@/screening/types').AudiometryData | null;
}

export interface PassportData {
  passportNumber: string;
  holderName: string;
  phone: string;
  totalScreenings: number;
  latestScreening: PassportScreeningItem | null;
  screeningHistory: PassportScreeningItem[];
  appointments: Appointment[];
  medicalNotice: string;
}

export interface WeeklyHour {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  start: string;
  end: string;
}

export interface SpecialistApplicationResponse {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  name: string;
  title: string;
  facilityName: string;
  contactPhone: string;
  createdAt: string;
  alreadySubmitted?: boolean;
}

export type SpecialistState = 'none' | 'pending' | 'rejected' | 'approved';

export interface SpecialistTimeOff {
  index: number;
  from: string;
  to: string;
  reason: string;
}

export interface SpecialistMe {
  state: SpecialistState;
  application: {
    id: string;
    status: 'pending' | 'approved' | 'rejected';
    name: string;
    title: string;
    facilityName: string;
    regionName: string;
    contactPhone: string;
    rejectionReason: string;
    adminNotes: string;
    reviewedAt: string | null;
    createdAt: string;
  } | null;
  audiologist: {
    id: string;
    name: string;
    title: string;
    photoUrl: string | null;
    bio: { en: string; sw: string };
    clinicName: string;
    languages: Lang[];
    services: { id: string; name?: { en: string; sw: string } }[];
    slotMinutes: number;
    weeklyHours: WeeklyHour[];
    timeOff: SpecialistTimeOff[];
    isActive: boolean;
    contactPhone: string;
  } | null;
}

export interface SpecialistAppointment {
  id: string;
  status: AppointmentStatus;
  startAt: string;
  endAt: string;
  patient: { name: string; phone: string };
  serviceId: string;
  serviceName: string;
  bookedFor: { type: 'self' | 'child' | 'other'; name: string; ageYears: number | null };
  note: string;
  cancelledBy: string | null;
  cancelReason: string | null;
}
