export interface Doctor {
  id: string;
  name: string;
  image: string;
  speciality: string;
  degree: string;
  experience: string;
  about: string;
  available: boolean;
  fees: number;
  currency: string;
  addressLine1: string;
  addressLine2: string;
}

/** What a doctor sees and edits about themselves */
export interface DoctorSelf extends Doctor {
  /** Minutes after midnight, clinic time */
  opensAt: number;
  closesAt: number;
  /** 0 is Sunday */
  workDays: number[];
  /** YYYY-MM-DD */
  daysOff: string[];
}

export interface SlotDay {
  date: string;
  slots: { startsAt: string; time: string; available: boolean }[];
}

export type Gender = "MALE" | "FEMALE" | "OTHER";

export interface Profile {
  name: string;
  email: string;
  image: string | null;
  phone: string | null;
  gender: Gender | null;
  dob: string | null;
  addressLine1: string;
  addressLine2: string;
  verified: boolean;
}

export interface Appointment {
  id: string;
  /** Clinic-local, YYYY-MM-DD and HH:mm */
  date: string;
  time: string;
  status: "BOOKED" | "COMPLETED" | "CANCELLED";
  amount: number;
  currency: string;
  payment: "UNPAID" | "PAID" | "REFUNDING" | "REFUNDED" | "REFUND_FAILED";
  canCancel: boolean;
  canComplete: boolean;
  doctor: Pick<
    Doctor,
    "id" | "name" | "image" | "speciality" | "addressLine1" | "addressLine2"
  >;
  patient: { name: string; image: string | null; dob: string | null };
}

export interface AppointmentPage {
  items: Appointment[];
  page: number;
  pages: number;
  total: number;
}

export interface DashboardStats {
  appointments: number;
  patients: number;
  earnings: number;
  currency: string;
  latest: Appointment[];
  /** Admin only */
  doctors?: number;
}

export type StaffRole = "admin" | "doctor";
