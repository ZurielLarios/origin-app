export type UserRole = 'admin' | 'user' | 'coach_caja';
export type SubscriptionStatus = 'Activa' | 'Suspendida';

export function getRoleLabel(role: UserRole): string {
  if (role === 'admin') return 'Admin';
  if (role === 'user') return 'Socio';
  return 'Coach/Caja';
}

export interface Membership { type: string; includes: string[]; plan: string; purchase_date: string; expiry_date: string; }
export interface NotificationSettings { account: boolean; promos: boolean; newsletter: boolean; }
export interface SubscriptionAlertSettings { expiryReminder: boolean; paymentReceiptEmail: boolean; daysBeforeExpiry: number; }

export interface User {
  id: string; phone: string; email?: string; pin: string; full_name: string; role: UserRole;
  member_since: string; subscription_status: SubscriptionStatus; streak: number;
  routineProgress: string[]; membership: Membership; notifications: NotificationSettings;
  subscriptionAlerts?: SubscriptionAlertSettings; weeklyHours?: number; dailyHours?: number;
  isFounder?: boolean; avatarUri?: string; bodyMetrics?: { date: string; weight: number; height: number }[];
}

export interface CoachWorkLog { id: string; coachId: string; coachName: string; date: string; loginAt: string; logoutAt?: string; minutesWorked: number; active: boolean; }
export interface RoutineDay { day: string; exercises: string[]; }
export interface CancellationRequest { id: string; saleId: string; saleTotal: number; sellerName: string; requestedBy: string; date: string; status: 'pending' | 'approved' | 'rejected'; }
export interface SupportMessage { id: string; userId: string; userName: string; message: string; date: string; }
export interface SubscriptionEmailAlert { id: string; userId: string; userName: string; email: string; subject: string; body: string; sentAt: string; }
export interface PromoNotification { id: string; title: string; message: string; rewardText: string; code: string; sentAt: string; claimedByUserIds: string[]; notificationId?: string; }
export interface Newsletter {
  id: number;
  title: string;
  content: string;
  image: string;
  date: string;
}

export interface Product { id: number; name: string; price: number; stock: number; image: string; }
export interface CartItem { id: number; name?: string; price?: number; quantity: number; }
export interface GymClass { id: string; title: string; time: string; instructor: string; capacity: number; booked: number; bookedBy?: string[]; }
export interface Shift { id: string; cashierId: string; date: string; clockIn: string; clockOut: string; isActive: boolean; openingCash: number; closingCash?: number; cashCollected: number; }
export interface CheckInRecord { userId: string; date: string; localDate: string; type?: 'in' | 'out'; source?: 'qr' | 'manual' | 'sale'; }
export interface Expense { id: string; date: string; concept: string; amount: number; category: 'Renta' | 'Servicios' | 'Mantenimiento' | 'Sueldos' | 'Otros'; }
export interface Sale { id: string; date: string; method: 'cash' | 'card' | string; total: number; cashierId?: string; cashierName?: string; status?: 'completed' | 'cancelled'; items?: CartItem[]; }

export interface FounderOffer { id: string; title: string; badge: string; description: string; code: string; }

export const getLocalDateStr = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const founderOffers: FounderOffer[] = [
  { id: 'fo-1', title: '30% OFF en Suplementos', badge: 'FUNDADOR VIP', description: 'Descuento directo en Proteína Whey y Creatina.', code: 'FOUNDER30' },
  { id: 'fo-2', title: '2 Pases de Invitado al Mes', badge: 'EXCLUSIVO', description: 'Trae a un amigo a entrenar sin costo adicional.', code: 'FOUNDERPASS' },
];

export const initialPromos: PromoNotification[] = [
  { id: 'promo-welcome-1', title: '¡Bienvenido a ORIGIN!', message: 'Reclama una bebida energética gratis.', rewardText: 'Bebida o 15% OFF', code: 'REGALO-PUSH', sentAt: '2026-12-04', claimedByUserIds: [] },
];

const today = getLocalDateStr();
const nextMonth = getLocalDateStr(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
const nextYear = getLocalDateStr(new Date(new Date().setFullYear(new Date().getFullYear() + 1)));

export const mockUsers: User[] = [];

export const mockCoachLogs: CoachWorkLog[] = [];
export const mockProducts: Product[] = [];
export const mockClasses: GymClass[] = [];
export const mockShifts: Shift[] = [];
export const mockRoutine: RoutineDay[] = [];
export const mockHistory = [];
export const mockNewsletters: Newsletter[] = [
  {
    id: 1,
    title: 'Rutina de Hipertrofia para Principiantes',
    content: 'Si estás buscando ganar masa muscular, esta rutina de 4 días es perfecta para ti.\n\nDía 1: Pecho y Tríceps.\nDía 2: Espalda y Bíceps.\nDía 3: Pierna.\nDía 4: Hombro y Abdomen.',
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=500',
    date: '2026-11-20',
  },
  {
    id: 2,
    title: 'Los 5 Mejores Alimentos para Ganar Músculo',
    content: 'Para construir músculo, necesitas los nutrientes adecuados. Aquí te dejamos los 5 esenciales:\n\n1. Pechuga de pollo\n2. Huevos enteros\n3. Avena\n4. Salmón\n5. Brócoli.',
    image: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=500',
    date: '2026-11-25',
  }
];
