import { createContext, useState, useContext, useEffect, useMemo, useCallback, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as Crypto from 'expo-crypto';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from '../lib/supabase';
import { persistAvatar, deleteAvatar } from '../lib/avatarStorage';
import { schedulePromoNotification, dismissNotificationByIdentifier, dismissAllNotifications as dismissAllService } from '../lib/notificationService';
import { enqueueAction, flushQueue } from '../lib/syncQueue';
import {
  mockUsers, mockProducts, mockClasses, mockShifts, mockRoutine, mockCoachLogs, initialPromos,
  getLocalDateStr, User, UserRole, Product, CartItem, GymClass, Shift, CheckInRecord, Sale,
  SupportMessage, RoutineDay, CancellationRequest, SubscriptionEmailAlert, SubscriptionAlertSettings,
  CoachWorkLog, PromoNotification, Expense,
} from '../lib/mockDatabase';

// --- TIPOS ---
interface NewUserInput { full_name: string; phone: string; email?: string; pin: string; role?: UserRole; weeklyHours?: number; dailyHours?: number; isFounder?: boolean; membership?: Partial<User['membership']>; notifications?: Partial<User['notifications']>; }
interface NewPromoInput { title: string; message: string; rewardText: string; code: string; }
interface NewProductInput { name: string; price: number; stock: number; image: string; }
interface NewClassInput { title: string; time: string; instructor: string; capacity: number; }

interface AuthContextType {
  user: User | null; users: User[]; products: Product[]; checkins: CheckInRecord[]; sales: Sale[]; classes: GymClass[]; shifts: Shift[]; coachLogs: CoachWorkLog[]; messages: SupportMessage[]; routines: Record<string, RoutineDay[]>; cancellationRequests: CancellationRequest[]; emailAlerts: SubscriptionEmailAlert[]; promos: PromoNotification[]; expenses: Expense[];
  newsletters: any[];
  addNewsletter: (title: string, content: string, localImageUri: string | null) => Promise<void>; isLoaded: boolean;
  streakMilestone: number | null;
  login: (identifier: string, pin: string) => Promise<boolean>;
  loginWithUserId: (userId: string) => boolean;
  logout: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  renewMembership: (userId: string) => void;
  purchaseMembership: (userId: string, planName: string, price: number, days: number) => Promise<void>;
  updateSubscriptionContact: (userId: string, email: string, settings: SubscriptionAlertSettings) => void;
  sendSubscriptionAlertEmail: (targetUserId: string) => SubscriptionEmailAlert | null;
  deductStock: (cart: CartItem[]) => boolean;
  addProduct: (newProd: NewProductInput) => void;
  updateProduct: (id: number, updates: Partial<Product>) => void;
  deleteProduct: (id: number) => void;
  addClass: (newClass: NewClassInput) => Promise<void>;
  registerCheckIn: (userId: string, source?: 'qr' | 'manual' | 'sale') => Promise<void>;
  registerWorkCheckIn: (userId: string, type: 'in' | 'out') => Promise<void>;
  registerCheckOut: (userId: string) => void;
  isCurrentlyInside: (userId: string) => boolean;
  hasCheckedInToday: (userId: string) => boolean;
  registerSale: (sale: Omit<Sale, 'id'> & { id?: string }) => Promise<Sale>;
  requestCancellation: (saleId: string) => void;
  resolveCancellation: (requestId: string, approve: boolean) => void;
  bookClass: (classId: string) => Promise<void>;
  registerUser: (newUser: NewUserInput) => Promise<void>;
  deleteUser: (targetUserId: string) => { ok: boolean; reason?: string };
  createAndSendPromo: (promo: NewPromoInput) => Promise<PromoNotification>;
  claimPromoReward: (promoId: string) => { ok: boolean; message: string };
  setStreakForTest: (days: number) => void;
  toggleExercise: (exercise: string) => void;
  createRoutine: (userId: string, routine: RoutineDay[]) => void;
  sendMessage: (text: string) => void;
  updateCashierSchedule: (cashierId: string, weeklyHours: number, dailyHours: number) => void;
  openCashierShift: (cashierId: string, openingCash: number) => Promise<void>;
  closeCashierShift: (cashierId: string, closingCash: number) => Promise<void>;
  updateAvatar: (userId: string, localUri: string | null) => Promise<void>;
  updateUserRole: (userId: string, newRole: UserRole) => Promise<void>;
  updateBodyMetrics: (userId: string, weight: number, height: number) => Promise<void>;
  dismissPromoNotification: (promoId: string) => Promise<void>;
  dismissAllNotifications: () => Promise<void>;
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;
  clearStreakMilestone: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const STORAGE_KEYS = { USERS: '@origin_users', PRODUCTS: '@origin_products', CHECKINS: '@origin_checkins', SALES: '@origin_sales', CLASSES: '@origin_classes', SHIFTS: '@origin_shifts', COACH_LOGS: '@origin_coach_logs', MESSAGES: '@origin_messages', ROUTINES: '@origin_routines', CANCELLATIONS: '@origin_cancellations', EMAIL_ALERTS: '@origin_email_alerts', PROMOS: '@origin_promos', EXPENSES: '@origin_expenses', CURRENT_USER_ID: '@origin_currentUserId' };

export function isShiftActive(shift: Shift): boolean { return Boolean(shift.isActive) || shift.clockOut === 'En turno'; }
export function getActiveShiftForCashier(shifts: Shift[], cashierId: string): Shift | undefined { return shifts.find((s) => s.cashierId === cashierId && isShiftActive(s)); }
function normalizeRole(rawRole: unknown): UserRole { if (rawRole === 'admin') return 'admin'; if (rawRole === 'user') return 'user'; return 'coach_caja'; }
function safeParse<T>(raw: string | null | undefined): T | null { if (typeof raw !== 'string' || raw.length === 0) return null; try { return JSON.parse(raw) as T; } catch { return null; } }
function getCurrentTimeHHMM(): string { const now = new Date(); return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`; }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>(mockUsers);
  const [products, setProducts] = useState<Product[]>(mockProducts);
  const [checkins, setCheckins] = useState<CheckInRecord[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [classes, setClasses] = useState<GymClass[]>(mockClasses);
  const [shifts, setShifts] = useState<Shift[]>(mockShifts);
  const [coachLogs, setCoachLogs] = useState<CoachWorkLog[]>(mockCoachLogs);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [routines, setRoutines] = useState<Record<string, RoutineDay[]>>({ 'user-1': mockRoutine });
  const [cancellationRequests, setCancellationRequests] = useState<CancellationRequest[]>([]);
  const [emailAlerts, setEmailAlerts] = useState<SubscriptionEmailAlert[]>([]);
  const [promos, setPromos] = useState<PromoNotification[]>(initialPromos);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [newsletters, setNewsletters] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [streakMilestone, setStreakMilestone] = useState<number | null>(null);

  const user = useMemo(() => (currentUserId ? users.find((u) => u.id === currentUserId) ?? null : null), [currentUserId, users]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const entries = await AsyncStorage.multiGet(Object.values(STORAGE_KEYS));
        const dataMap = Object.fromEntries(entries);

        const parsedUsers = safeParse<User[]>(dataMap[STORAGE_KEYS.USERS]);
        if (Array.isArray(parsedUsers) && parsedUsers.length > 0) setUsers(parsedUsers.map((u) => ({ ...u, role: normalizeRole(u.role) })));

        const parsedProducts = safeParse<Product[]>(dataMap[STORAGE_KEYS.PRODUCTS]); if (Array.isArray(parsedProducts)) setProducts(parsedProducts);
        const parsedCheckins = safeParse<CheckInRecord[]>(dataMap[STORAGE_KEYS.CHECKINS]); if (Array.isArray(parsedCheckins)) setCheckins(parsedCheckins);
        const parsedSales = safeParse<Sale[]>(dataMap[STORAGE_KEYS.SALES]); if (Array.isArray(parsedSales)) setSales(parsedSales);
        const parsedClasses = safeParse<GymClass[]>(dataMap[STORAGE_KEYS.CLASSES]); if (Array.isArray(parsedClasses)) setClasses(parsedClasses);
        const parsedShifts = safeParse<Shift[]>(dataMap[STORAGE_KEYS.SHIFTS]); if (Array.isArray(parsedShifts)) setShifts(parsedShifts);
        const parsedCoachLogs = safeParse<CoachWorkLog[]>(dataMap[STORAGE_KEYS.COACH_LOGS]); if (Array.isArray(parsedCoachLogs)) setCoachLogs(parsedCoachLogs);
        const parsedMessages = safeParse<SupportMessage[]>(dataMap[STORAGE_KEYS.MESSAGES]); if (Array.isArray(parsedMessages)) setMessages(parsedMessages);
        const parsedRoutines = safeParse<Record<string, RoutineDay[]>>(dataMap[STORAGE_KEYS.ROUTINES]); if (parsedRoutines && typeof parsedRoutines === 'object') setRoutines(parsedRoutines);
        const parsedCancellations = safeParse<CancellationRequest[]>(dataMap[STORAGE_KEYS.CANCELLATIONS]); if (Array.isArray(parsedCancellations)) setCancellationRequests(parsedCancellations);
        const parsedEmailAlerts = safeParse<SubscriptionEmailAlert[]>(dataMap[STORAGE_KEYS.EMAIL_ALERTS]); if (Array.isArray(parsedEmailAlerts)) setEmailAlerts(parsedEmailAlerts);
        const parsedPromos = safeParse<PromoNotification[]>(dataMap[STORAGE_KEYS.PROMOS]); if (Array.isArray(parsedPromos) && parsedPromos.length > 0) setPromos(parsedPromos);
        const parsedExpenses = safeParse<Expense[]>(dataMap[STORAGE_KEYS.EXPENSES]); if (Array.isArray(parsedExpenses)) setExpenses(parsedExpenses);
        
        const savedUserId = dataMap[STORAGE_KEYS.CURRENT_USER_ID];
        if (typeof savedUserId === 'string' && savedUserId.length > 0) setCurrentUserId(savedUserId);
      } catch (e) { console.error('Error cargando datos locales:', e); } finally { setIsLoaded(true); }
    };
    loadData();
  }, []);

  // Sincronización con Supabase
  useEffect(() => {
    if (!isLoaded) return;
    const fetchCloudData = async () => {
          try {
            await flushQueue();

            const { data: cloudProducts } = await supabase.from('products').select('*');
            if (cloudProducts && cloudProducts.length > 0) setProducts(cloudProducts.map((p: any) => ({ id: p.id, name: p.name, price: p.price, stock: p.stock, image: p.image || 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=200' })));

            const { data: cloudUsers } = await supabase.from('users').select('*');
            if (cloudUsers && cloudUsers.length > 0) setUsers(cloudUsers.map((u: any) => ({ id: u.id, phone: u.phone, email: u.email, pin: u.pin, full_name: u.full_name, role: u.role, subscription_status: u.subscription_status, streak: u.streak, routineProgress: u.routine_progress || [], membership: u.membership || {}, notifications: u.notifications || { account: true, promos: true, newsletter: true }, isFounder: u.is_founder, member_since: u.created_at ? u.created_at.split('T')[0] : getLocalDateStr(), bodyMetrics: u.body_metrics || [] })));

            const { data: cloudSales } = await supabase.from('sales').select('*').order('date', { ascending: false });
            if (cloudSales && cloudSales.length > 0) setSales(cloudSales.map((s: any) => ({ id: s.id, date: s.date, method: s.method, total: s.total, cashierId: s.cashier_id, cashierName: s.cashier_name, status: s.status, items: s.items })));

            const { data: cloudClasses } = await supabase.from('classes').select('*');
            if (cloudClasses && cloudClasses.length > 0) setClasses(cloudClasses.map((c: any) => ({ id: c.id, title: c.title, time: c.time, instructor: c.instructor, capacity: c.capacity, booked: c.booked, bookedBy: c.booked_by || [] })));

            const { data: cloudShifts } = await supabase.from('shifts').select('*').order('date', { ascending: false });
            if (cloudShifts && cloudShifts.length > 0) setShifts(cloudShifts.map((sh: any) => ({ id: sh.id, cashierId: sh.cashier_id, date: sh.date, clockIn: sh.clock_in, clockOut: sh.clock_out, isActive: sh.is_active, openingCash: sh.opening_cash, closingCash: sh.closing_cash, cashCollected: sh.cash_collected })));

            const { data: cloudCheckins } = await supabase.from('checkins').select('*').order('date', { ascending: false });
            if (cloudCheckins && cloudCheckins.length > 0) setCheckins(cloudCheckins.map((chk: any) => ({ userId: chk.user_id, date: chk.date, localDate: chk.local_date, type: chk.type, source: chk.source })));

            const { data: cloudExpenses } = await supabase.from('expenses').select('*').order('date', { ascending: false });
            if (cloudExpenses && cloudExpenses.length > 0) setExpenses(cloudExpenses.map((ex: any) => ({ id: ex.id, date: ex.date, concept: ex.concept, amount: ex.amount, category: ex.category })));

            const { data: cloudNews } = await supabase.from('newsletters').select('*').order('id', { ascending: false });
            if (cloudNews && cloudNews.length > 0) setNewsletters(cloudNews);

          } catch (error) {
            console.error('Error de conexión con Supabase:', error);
          }
        };
        fetchCloudData();
        }, [isLoaded]);

  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users)).catch(console.error); }, [users, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products)).catch(console.error); }, [products, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify(checkins)).catch(console.error); }, [checkins, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales)).catch(console.error); }, [sales, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.CLASSES, JSON.stringify(classes)).catch(console.error); }, [classes, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(shifts)).catch(console.error); }, [shifts, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.COACH_LOGS, JSON.stringify(coachLogs)).catch(console.error); }, [coachLogs, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(messages)).catch(console.error); }, [messages, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.ROUTINES, JSON.stringify(routines)).catch(console.error); }, [routines, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.CANCELLATIONS, JSON.stringify(cancellationRequests)).catch(console.error); }, [cancellationRequests, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.EMAIL_ALERTS, JSON.stringify(emailAlerts)).catch(console.error); }, [emailAlerts, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.PROMOS, JSON.stringify(promos)).catch(console.error); }, [promos, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses)).catch(console.error); }, [expenses, isLoaded]);
  
  useEffect(() => {
    if (isLoaded) {
      if (currentUserId) AsyncStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, currentUserId).catch(console.error);
      else AsyncStorage.removeItem(STORAGE_KEYS.CURRENT_USER_ID).catch(console.error);
    }
  }, [currentUserId, isLoaded]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => { if (state.isConnected) flushQueue().catch(console.error); });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const today = getLocalDateStr();
    setUsers(prev => prev.map(u => (u.role === 'user' && u.membership.expiry_date < today && u.subscription_status === 'Activa') ? { ...u, subscription_status: 'Suspendida' } : u));
  }, [isLoaded]);

  // MIGRACIÓN DE PINES
  useEffect(() => {
    if (!isLoaded) return;
    const migratePins = async () => {
      let needsUpdate = false;
      const updatedUsers = await Promise.all(users.map(async (u) => {
        if (u.pin.length <= 4) { needsUpdate = true; const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, u.pin); await supabase.from('users').update({ pin: hashed }).eq('id', u.id); return { ...u, pin: hashed }; }
        return u;
      }));
      if (needsUpdate) setUsers(updatedUsers);
    };
    migratePins();
  }, [isLoaded]);

  const clearStreakMilestone = useCallback(() => setStreakMilestone(null), []);

  const login = useCallback(async (identifier: string, pin: string) => {
    const cleanId = identifier.trim().toLowerCase();
    const hashedPin = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, pin.trim());

    // 1. Buscar local
    let found = users.find((u) => {
      const matchesPhone = u.phone.toLowerCase() === cleanId;
      const matchesEmail = (u.email ?? '').toLowerCase() === cleanId;
      const matchesId = u.id.toLowerCase() === cleanId;
      const pinMatches = u.pin === hashedPin || u.pin === pin;
      return (matchesPhone || matchesEmail || matchesId) && pinMatches;
    });

    // 2. Si no está, buscar en Supabase
    if (!found) {
      try {
        const { data: allCloudUsers, error } = await supabase.from('users').select('*');
        
        if (error) {
          throw new Error(`[SUPABASE] ${error.message} (Código: ${error.code})`);
        }

        if (allCloudUsers && allCloudUsers.length > 0) {
          const mappedUsers = allCloudUsers.map((u: any) => ({
            id: u.id, phone: u.phone, email: u.email, pin: u.pin, full_name: u.full_name, role: u.role, 
            subscription_status: u.subscription_status, streak: u.streak, routineProgress: u.routine_progress || [], 
            membership: u.membership || {}, notifications: u.notifications || { account: true, promos: true, newsletter: true },
            isFounder: u.is_founder, member_since: u.created_at ? u.created_at.split('T')[0] : getLocalDateStr(),
            bodyMetrics: u.body_metrics || []
          }));
          setUsers(mappedUsers);

          found = mappedUsers.find((u) => {
            const matchesPhone = u.phone.toLowerCase() === cleanId;
            const matchesEmail = (u.email ?? '').toLowerCase() === cleanId;
            const matchesId = u.id.toLowerCase() === cleanId;
            const pinMatches = u.pin === hashedPin || u.pin === pin;
            return (matchesPhone || matchesEmail || matchesId) && pinMatches;
          });
        }
      } catch (e: any) {
        throw new Error(e.message || '[RED] Fallo de conexión a internet.');
      }
    }

    if (found) {
      setCurrentUserId(found.id);
      return true;
    }
    return false;
  }, [users]);

  

  

  const loginWithUserId = useCallback((userId: string) => {
    const found = users.find((u) => u.id === userId);
    if (found) {
      setCurrentUserId(found.id);
      return true;
    }
    return false;
  }, [users]);

  const logout = useCallback(async () => {
    if (user?.role === 'coach_caja') {
      setCoachLogs((prev) => prev.map((log) => { if (log.coachId === user.id && log.active) { return { ...log, active: false, logoutAt: getCurrentTimeHHMM() }; } return log; }));
    }
    setCurrentUserId(null);
    await AsyncStorage.removeItem(STORAGE_KEYS.CURRENT_USER_ID);
  }, [user]);

  const resetDemoData = useCallback(async () => {
    await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
    setUsers(mockUsers); setProducts(mockProducts); setCheckins([]); setSales([]); setClasses(mockClasses); setShifts(mockShifts); setCoachLogs(mockCoachLogs); setMessages([]); setRoutines({}); setCancellationRequests([]); setEmailAlerts([]); setPromos(initialPromos); setExpenses([]); setCurrentUserId(null);
  }, []);

  const purchaseMembership = useCallback(async (userId: string, planName: string, price: number, days: number) => {
    const newDate = new Date(); newDate.setDate(newDate.getDate() + days); const expiry = getLocalDateStr(newDate); const today = getLocalDateStr();
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, subscription_status: 'Activa', membership: { ...u.membership, plan: planName, purchase_date: today, expiry_date: expiry } } : u));
    const newSale: Sale = { id: Crypto.randomUUID(), date: today, method: 'cash', total: price, cashierId: currentUserId ?? 'system', cashierName: user?.full_name ?? 'Sistema', status: 'completed', items: [{ id: 9999, name: `Membresía: ${planName}`, quantity: 1, price }] };
    setSales((prev) => [newSale, ...prev]);
    const netInfo = await NetInfo.fetch();
    const payload = { id: newSale.id, date: newSale.date, method: newSale.method, total: newSale.total, cashier_id: newSale.cashierId, cashier_name: newSale.cashierName, status: newSale.status, items: newSale.items };
    if (netInfo.isConnected) { await supabase.from('sales').insert(payload); await supabase.from('users').update({ subscription_status: 'Activa', membership: { plan: planName, purchase_date: today, expiry_date: expiry, includes: ['Gym'], type: 'Mensual' } }).eq('id', userId); }
    else { enqueueAction({ type: 'insert', table: 'sales', payload }); enqueueAction({ type: 'update', table: 'users', payload: { subscription_status: 'Activa', membership: { plan: planName, purchase_date: today, expiry_date: expiry, includes: ['Gym'], type: 'Mensual' } }, match: { id: userId } }); }
  }, [currentUserId, user]);

  const renewMembership = useCallback((userId: string) => {
    const target = users.find(u => u.id === userId); if (!target) return;
    let price = 450; if (target.membership.plan === 'Plan Élite') price = 850; if (target.membership.type === 'Anual') price = 4500;
    const newSale: Sale = { id: Crypto.randomUUID(), date: getLocalDateStr(), method: 'cash', total: price, cashierId: currentUserId ?? 'system', cashierName: user?.full_name ?? 'Admin', status: 'completed', items: [{ id: 9999, name: `Renovación: ${target.membership.plan}`, quantity: 1, price }] };
    setSales((prev) => [newSale, ...prev]);
    setUsers((prev) => prev.map((u) => { if (u.id !== userId) return u; const newDate = new Date(); newDate.setDate(newDate.getDate() + 30); return { ...u, subscription_status: 'Activa', membership: { ...u.membership, expiry_date: getLocalDateStr(newDate) } }; }));
  }, [users, currentUserId, user]);

  const updateSubscriptionContact = useCallback((userId: string, email: string, settings: SubscriptionAlertSettings) => {
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, email: email.trim(), subscriptionAlerts: { ...settings } } : u));
  }, []);

  const sendSubscriptionAlertEmail = useCallback((targetUserId: string): SubscriptionEmailAlert | null => {
    const target = users.find((u) => u.id === targetUserId); if (!target) return null;
    const alertEntry: SubscriptionEmailAlert = { id: `alert-${Date.now()}`, userId: target.id, userName: target.full_name, email: target.email?.trim() || `${target.phone}@origingym.mx`, subject: `Alerta de Suscripción ORIGIN`, body: `Hola ${target.full_name}, tu plan vence el ${target.membership.expiry_date}.`, sentAt: new Date().toISOString() };
    setEmailAlerts((prev) => [alertEntry, ...prev]); return alertEntry;
  }, [users]);

  const deductStock = useCallback((cart: CartItem[]) => {
    const qtyMap = new Map<number, number>(); for (const item of cart) qtyMap.set(item.id, (qtyMap.get(item.id) ?? 0) + item.quantity);
    for (const [id, needed] of qtyMap.entries()) { const prod = products.find((p) => p.id === id); if (!prod || prod.stock < needed) return false; }
    setProducts((prev) => prev.map((p) => { const deducted = qtyMap.get(p.id); return deducted ? { ...p, stock: Math.max(0, p.stock - deducted) } : p; })); return true;
  }, [products]);

  const addProduct = useCallback((newProd: NewProductInput) => { setProducts((prev) => [{ ...newProd, id: Date.now() }, ...prev]); }, []);
  const updateProduct = useCallback((id: number, updates: Partial<Product>) => { setProducts(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p)); }, []);
  const deleteProduct = useCallback((id: number) => { setProducts(prev => prev.filter(p => p.id !== id)); }, []);

  const addClass = useCallback(async (newClass: NewClassInput) => {
    const created = { ...newClass, id: Crypto.randomUUID(), booked: 0, bookedBy: [] };
    setClasses((prev) => [created, ...prev]);
    const netInfo = await NetInfo.fetch(); const payload = { id: created.id, title: created.title, time: created.time, instructor: created.instructor, capacity: created.capacity, booked: 0, booked_by: [] };
    if (netInfo.isConnected) { const { error } = await supabase.from('classes').insert(payload); if (error) enqueueAction({ type: 'insert', table: 'classes', payload }); } else { enqueueAction({ type: 'insert', table: 'classes', payload }); }
  }, []);

  const bookClass = useCallback(async (classId: string) => {
    if (!currentUserId) return;
    const targetClass = classes.find(c => c.id === classId); if (!targetClass) return;
    const bookedBy = targetClass.bookedBy || []; const hasBooked = bookedBy.includes(currentUserId);
    let newBooked = targetClass.booked; let newBookedBy = [...bookedBy];
    if (hasBooked) { newBooked = Math.max(0, targetClass.booked - 1); newBookedBy = bookedBy.filter(id => id !== currentUserId); } 
    else { if (targetClass.booked >= targetClass.capacity) return; newBooked = targetClass.booked + 1; newBookedBy.push(currentUserId); }
    setClasses((prev) => prev.map((c) => (c.id === classId ? { ...c, booked: newBooked, bookedBy: newBookedBy } : c)));
    const netInfo = await NetInfo.fetch(); const payload = { booked: newBooked, booked_by: newBookedBy };
    if (netInfo.isConnected) { const { error } = await supabase.from('classes').update(payload).eq('id', classId); if (error) enqueueAction({ type: 'update', table: 'classes', payload, match: { id: classId } }); } 
    else { enqueueAction({ type: 'update', table: 'classes', payload, match: { id: classId } }); }
  }, [currentUserId, classes]);

  
  const addNewsletter = useCallback(async (title: string, content: string, localImageUri: string | null) => {
    try {
      let publicImageUrl = '';
      if (localImageUri) {
        const compressed = await ImageManipulator.manipulateAsync(localImageUri, [{ resize: { width: 800 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG });
        const fileName = `blog-${Date.now()}.jpg`;
        const response = await fetch(compressed.uri);
        const blob = await response.blob();
        const { error } = await supabase.storage.from('blog').upload(fileName, blob, { contentType: 'image/jpeg' });
        if (!error) {
          const { data } = supabase.storage.from('blog').getPublicUrl(fileName);
          publicImageUrl = data.publicUrl;
        }
      }

      const newEntry = {
        title,
        content,
        image: publicImageUrl || 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=500',
        date: getLocalDateStr()
      };

      setNewsletters((prev) => [newEntry, ...prev]);
      await supabase.from('newsletters').insert(newEntry);
    } catch (e) {
      console.error('Error guardando noticia', e);
    }
  }, []);

  const registerCheckIn = useCallback(
    async (userId: string, source: 'qr' | 'manual' | 'sale' = 'qr') => {
      const now = new Date();
      const today = getLocalDateStr(now);

      setCheckins((prev) => [...prev, { userId, date: now.toISOString(), localDate: today, type: 'in', source }]);
      
      const targetUser = users.find(u => u.id === userId);
      let currentStreak = targetUser?.streak || 0;
      
      const hasCheckedToday = checkins.some(c => c.userId === userId && c.localDate === today && c.type === 'in');
      if (!hasCheckedToday) {
        currentStreak += 1;
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, streak: currentStreak } : u)));
        const isMilestone = [1, 5, 10, 15, 30, 50, 100].includes(currentStreak) || (currentStreak > 100 && currentStreak % 50 === 0);
        if (isMilestone) setStreakMilestone(currentStreak);
      }

      const netInfo = await NetInfo.fetch();
      const payload = { user_id: userId, date: now.toISOString(), local_date: today, type: 'in', source };
      
      if (netInfo.isConnected) {
        await supabase.from('checkins').insert(payload);
        if (!hasCheckedToday) await supabase.from('users').update({ streak: currentStreak }).eq('id', userId);
      } else {
        enqueueAction({ type: 'insert', table: 'checkins', payload });
        if (!hasCheckedToday) enqueueAction({ type: 'update', table: 'users', payload: { streak: currentStreak }, match: { id: userId } });
      }
    },
    [users, checkins]
  );

  const registerWorkCheckIn = useCallback(async (userId: string, type: 'in' | 'out') => {
    const now = new Date();
    const today = getLocalDateStr(now);
    const timeStr = getCurrentTimeHHMM();
    
    const target = users.find(u => u.id === userId);
    if (!target) return;

    setCoachLogs((prev) => {
      if (type === 'in') {
        const newLog: CoachWorkLog = { id: `clog-${Date.now()}`, coachId: userId, coachName: target.full_name, date: today, loginAt: timeStr, minutesWorked: 0, active: true };
        return [newLog, ...prev];
      } else {
        return prev.map(log => {
          if (log.coachId === userId && log.active) {
            const [lh, lm] = log.loginAt.split(':').map(Number);
            const [nh, nm] = timeStr.split(':').map(Number);
            const diff = (nh * 60 + nm) - (lh * 60 + lm);
            return { ...log, active: false, logoutAt: timeStr, minutesWorked: diff > 0 ? diff : 15 };
          }
          return log;
        });
      }
    });

    const netInfo = await NetInfo.fetch();
    if (netInfo.isConnected) {
      if (type === 'in') {
        await supabase.from('coach_logs').insert({ coach_id: userId, coach_name: target.full_name, date: today, login_at: timeStr, active: true });
      } else {
        const activeLog = coachLogs.find(l => l.coachId === userId && l.active);
        if (activeLog) {
           await supabase.from('coach_logs').update({ logout_at: timeStr, active: false }).eq('id', activeLog.id);
        }
      }
    }
  }, [users, coachLogs]);

  const registerCheckOut = useCallback((userId: string) => {
    const now = new Date(); const today = getLocalDateStr(now);
    setCheckins((prev) => [...prev, { userId, date: now.toISOString(), localDate: today, type: 'out' }]);
  }, []);

  const registerSale = useCallback(
    async (saleInput: Omit<Sale, 'id'> & { id?: string }): Promise<Sale> => {
      const saleId = saleInput.id ?? Crypto.randomUUID();
      const activeShift = shifts.find((s) => isShiftActive(s));
      const activeShiftCashier = activeShift ? users.find((u) => u.id === activeShift.cashierId) : undefined;

      let cashierId = saleInput.cashierId;
      let cashierName = saleInput.cashierName;

      if (!cashierId) {
        if (user?.role === 'coach_caja' || user?.role === 'admin') {
          cashierId = user.id;
          cashierName = user.full_name;
        } else if (activeShiftCashier) {
          cashierId = activeShiftCashier.id;
          cashierName = activeShiftCashier.full_name;
        } else {
          cashierId = user?.id ?? 'system';
          cashierName = user?.role === 'user' ? `Socio (${user.full_name})` : 'Coach/Caja';
        }
      }

      const createdSale: Sale = { ...saleInput, id: saleId, cashierId, cashierName: cashierName ?? 'Coach/Caja', status: saleInput.status ?? 'completed' };
      setSales((prev) => [createdSale, ...prev]);

      if (user && user.role === 'user') {
        const now = new Date();
        setCheckins((prev) => [...prev, { userId: user.id, date: now.toISOString(), localDate: getLocalDateStr(now), type: 'in', source: 'sale' }]);
      }

      if (saleInput.method === 'cash' && cashierId) {
        setShifts((prev) => prev.map((sh) => sh.cashierId === cashierId && isShiftActive(sh) ? { ...sh, cashCollected: (Number(sh.cashCollected) || 0) + Number(saleInput.total || 0) } : sh));
      }

      const netInfo = await NetInfo.fetch();
      const payload = { id: createdSale.id, date: createdSale.date, method: createdSale.method, total: createdSale.total, cashier_id: cashierId, cashier_name: cashierName, status: createdSale.status, items: createdSale.items };
      
      if (netInfo.isConnected) {
        await supabase.from('sales').insert(payload);
      } else {
        enqueueAction({ type: 'insert', table: 'sales', payload });
      }

      return createdSale;
    },
    [user, users, shifts]
  );

  const requestCancellation = useCallback((saleId: string) => {
    if (!saleId) return;
    const targetSale = sales.find((s) => s.id === saleId);
    setCancellationRequests((prev) => [{ id: `cancel-${Date.now()}`, saleId, saleTotal: targetSale?.total ?? 0, sellerName: targetSale?.cashierName ?? 'Coach/Caja', requestedBy: user?.full_name ?? 'Usuario', date: new Date().toISOString(), status: 'pending' }, ...prev]);
  }, [sales, user]);

  const resolveCancellation = useCallback((requestId: string, approve: boolean) => {
    if (user?.role !== 'admin') return;
    const req = cancellationRequests.find((r) => r.id === requestId); if (!req) return;
    setCancellationRequests((prev) => prev.map((r) => r.id === requestId ? { ...r, status: approve ? 'approved' : 'rejected' } : r));
    if (approve) {
      const targetSale = sales.find((s) => s.id === req.saleId);
      setSales((prev) => prev.map((s) => s.id === req.saleId ? { ...s, status: 'cancelled' } : s));
      if (targetSale?.items && targetSale.items.length > 0) setProducts((prev) => prev.map((p) => { const soldItem = targetSale.items?.find((it) => it.id === p.id); return soldItem ? { ...p, stock: p.stock + soldItem.quantity } : p; }));
    }
  }, [user, cancellationRequests, sales]);

  const registerUser = useCallback(async (newUser: NewUserInput) => {
    const today = getLocalDateStr(); const nextYear = new Date(); nextYear.setFullYear(nextYear.getFullYear() + 1);
    const assignedRole: UserRole = normalizeRole(newUser.role ?? 'user');
    const hashedPin = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, newUser.pin);
    const created: User = { full_name: newUser.full_name, phone: newUser.phone, email: newUser.email?.trim() || `${newUser.phone.trim()}@origingym.mx`, pin: hashedPin, id: Crypto.randomUUID(), role: assignedRole, isFounder: Boolean(newUser.isFounder), weeklyHours: assignedRole === 'coach_caja' ? newUser.weeklyHours ?? 40 : undefined, dailyHours: assignedRole === 'coach_caja' ? newUser.dailyHours ?? 8 : undefined, member_since: today, subscription_status: 'Activa', streak: 0, routineProgress: [], membership: { type: assignedRole === 'user' ? newUser.membership?.type ?? 'Mensual' : 'N/A', includes: assignedRole === 'user' ? newUser.membership?.includes ?? ['Gym'] : [], plan: assignedRole === 'user' ? newUser.membership?.plan ?? 'Básico' : assignedRole === 'admin' ? 'Administración' : 'Coach/Caja', purchase_date: assignedRole === 'user' ? newUser.membership?.purchase_date ?? today : '', expiry_date: assignedRole === 'user' ? newUser.membership?.expiry_date ?? getLocalDateStr(nextYear) : '' }, notifications: { account: newUser.notifications?.account ?? true, promos: newUser.notifications?.promos ?? true, newsletter: newUser.notifications?.newsletter ?? true }, subscriptionAlerts: { expiryReminder: true, paymentReceiptEmail: true, daysBeforeExpiry: 5 } };
    setUsers((prev) => [...prev, created]);
    const netInfo = await NetInfo.fetch();
    const payload = { id: created.id, phone: created.phone, email: created.email, pin: created.pin, full_name: created.full_name, role: created.role, membership: created.membership, notifications: created.notifications, is_founder: created.isFounder };
    if (netInfo.isConnected) { const { error } = await supabase.from('users').insert(payload); if (error) enqueueAction({ type: 'insert', table: 'users', payload }); } else { enqueueAction({ type: 'insert', table: 'users', payload }); }
  }, []);

  const deleteUser = useCallback((targetUserId: string): { ok: boolean; reason?: string } => {
    if (user?.role !== 'admin') return { ok: false, reason: 'Solo el administrador puede eliminar usuarios.' };
    if (targetUserId === currentUserId) return { ok: false, reason: 'No puedes eliminar tu propia sesión activa.' };
    const target = users.find((u) => u.id === targetUserId); if (!target) return { ok: false, reason: 'Usuario no encontrado.' };
    if (target.role === 'admin' && users.filter((u) => u.role === 'admin').length <= 1) return { ok: false, reason: 'Debe existir al menos un administrador.' };
    setUsers((prev) => prev.filter((u) => u.id !== targetUserId)); return { ok: true };
  }, [user, currentUserId, users]);

  const createAndSendPromo = useCallback(async (input: NewPromoInput): Promise<PromoNotification> => {
    const promoId = `promo-${Date.now()}`; const code = input.code.trim().toUpperCase() || `REGALO${Math.floor(100 + Math.random() * 900)}`;
    const title = input.title.trim(); const message = input.message.trim();
    const notificationId = await schedulePromoNotification(title, message, code, promoId);
    const created: PromoNotification = { id: promoId, title, message, rewardText: input.rewardText.trim() || 'Regalo especial ORIGIN', code, sentAt: getLocalDateStr(), claimedByUserIds: [], notificationId: notificationId ?? undefined };
    setPromos((prev) => [created, ...prev]); return created;
  }, []);

  const claimPromoReward = useCallback((promoId: string): { ok: boolean; message: string } => {
    if (!currentUserId) return { ok: false, message: 'Inicia sesión para reclamar.' };
    const target = promos.find((p) => p.id === promoId); if (!target) return { ok: false, message: 'Promoción no encontrada.' };
    if (target.claimedByUserIds.includes(currentUserId)) return { ok: false, message: `Ya reclamaste este regalo.` };
    setPromos((prev) => prev.map((p) => p.id === promoId ? { ...p, claimedByUserIds: [...p.claimedByUserIds, currentUserId] } : p));
    return { ok: true, message: `¡Regalo desbloqueado! Presenta el código ${target.code}.` };
  }, [currentUserId, promos]);

  const setStreakForTest = useCallback((days: number) => { if (!currentUserId) return; setUsers((prev) => prev.map((u) => (u.id === currentUserId ? { ...u, streak: days } : u))); }, [currentUserId]);
  
  const toggleExercise = useCallback((exercise: string) => {
    if (!currentUserId) return;
    setUsers((prev) => prev.map((u) => { if (u.id !== currentUserId) return u; const progress = u.routineProgress || []; const isDone = progress.includes(exercise); return { ...u, routineProgress: isDone ? progress.filter((e) => e !== exercise) : [...progress, exercise] }; }));
  }, [currentUserId]);

  const createRoutine = useCallback((userId: string, routine: RoutineDay[]) => { if (!userId) return; setRoutines((prev) => ({ ...prev, [userId]: routine })); }, []);
  const sendMessage = useCallback((text: string) => { const clean = text.trim(); if (!clean) return; setMessages((prev) => [{ id: `msg-${Date.now()}`, userId: user?.id ?? 'anonymous', userName: user?.full_name ?? 'Invitado', message: clean, date: new Date().toISOString() }, ...prev]); }, [user]);
  
  const updateCashierSchedule = useCallback((cashierId: string, weeklyHours: number, dailyHours: number) => {
    setUsers((prev) => prev.map((u) => u.id === cashierId ? { ...u, weeklyHours: Math.max(1, weeklyHours), dailyHours: Math.max(1, dailyHours) } : u));
  }, []);

  const openCashierShift = useCallback(async (cashierId: string, openingCash: number) => {
    const now = new Date(); const newShift: Shift = { id: Crypto.randomUUID(), cashierId, date: getLocalDateStr(now), clockIn: getCurrentTimeHHMM(), clockOut: 'En turno', isActive: true, openingCash: Math.max(0, openingCash), cashCollected: 0 };
    setShifts((prev) => [newShift, ...prev]);
    const netInfo = await NetInfo.fetch(); const payload = { id: newShift.id, cashier_id: newShift.cashierId, date: newShift.date, clock_in: newShift.clockIn, clock_out: newShift.clockOut, is_active: true, opening_cash: newShift.openingCash, cash_collected: 0 };
    if (netInfo.isConnected) { const { error } = await supabase.from('shifts').insert(payload); if (error) enqueueAction({ type: 'insert', table: 'shifts', payload }); } else { enqueueAction({ type: 'insert', table: 'shifts', payload }); }
  }, []);

  const closeCashierShift = useCallback(async (cashierId: string, closingCash: number) => {
    const endTime = getCurrentTimeHHMM(); const activeShift = shifts.find(s => s.cashierId === cashierId && isShiftActive(s));
    setShifts((prev) => prev.map((sh) => { if (sh.cashierId === cashierId && isShiftActive(sh)) return { ...sh, clockOut: endTime, isActive: false, closingCash: Math.max(0, closingCash) }; return sh; }));
    if (activeShift) {
      const netInfo = await NetInfo.fetch(); const payload = { clock_out: endTime, is_active: false, closing_cash: Math.max(0, closingCash) };
      if (netInfo.isConnected) { const { error } = await supabase.from('shifts').update(payload).eq('id', activeShift.id); if (error) enqueueAction({ type: 'update', table: 'shifts', payload, match: { id: activeShift.id } }); } else { enqueueAction({ type: 'update', table: 'shifts', payload, match: { id: activeShift.id } }); }
    }
  }, [shifts]);

  const updateAvatar = useCallback(async (userId: string, localUri: string | null) => {
    try {
      if (!localUri) { await deleteAvatar(userId); setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, avatarUri: undefined } : u))); return; }
      const compressed = await ImageManipulator.manipulateAsync(localUri, [{ resize: { width: 400, height: 400 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG });
      const fileName = `avatar-${userId}-${Date.now()}.jpg`; const response = await fetch(compressed.uri); const blob = await response.blob();
      const { error } = await supabase.storage.from('avatars').upload(fileName, blob, { contentType: 'image/jpeg' });
      let finalUri = compressed.uri;
      if (!error) { const { data } = supabase.storage.from('avatars').getPublicUrl(fileName); finalUri = data.publicUrl; await supabase.from('users').update({ avatar_uri: finalUri }).eq('id', userId); }
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, avatarUri: finalUri } : u)));
    } catch (e) { /* silencioso */ }
  }, []);

  const updateBodyMetrics = useCallback(async (userId: string, weight: number, height: number) => {
    const userObj = users.find((u) => u.id === userId); if (!userObj) return;
    const currentMetrics = userObj.bodyMetrics || []; const newEntry = { date: getLocalDateStr(), weight, height };
    const newMetrics = currentMetrics.length === 0 ? [newEntry] : [currentMetrics[0], newEntry];
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, bodyMetrics: newMetrics } : u)));
    if (currentMetrics.length > 0) {
      const initialWeight = currentMetrics[0].weight; const diff = Math.abs(initialWeight - weight);
      if (diff >= 5 && diff % 5 === 0) { const action = weight < initialWeight ? 'bajaste' : 'subiste'; await schedulePromoNotification('¡Felicidades!', `Has ${action} ${diff}kg.`, 'LOGRO-5KG', `milestone-${Date.now()}`); }
    }
  }, [users]);

  const updateUserRole = useCallback(async (userId: string, newRole: UserRole) => {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
    const netInfo = await NetInfo.fetch();
    if (netInfo.isConnected) {
      await supabase.from('users').update({ role: newRole }).eq('id', userId);
    } else {
      enqueueAction({ type: 'update', table: 'users', payload: { role: newRole }, match: { id: userId } });
    }
  }, []);

  const dismissPromoNotification = useCallback(async (promoId: string) => {
    const target = promos.find((p) => p.id === promoId); if (target?.notificationId) await dismissNotificationByIdentifier(target.notificationId);
    setPromos((prev) => prev.map((p) => (p.id === promoId ? { ...p, notificationId: undefined } : p)));
  }, [promos]);

  const dismissAllNotifications = useCallback(async () => { await dismissAllService(); setPromos((prev) => prev.map((p) => ({ ...p, notificationId: undefined }))); }, []);

  const addExpense = useCallback(async (input: Omit<Expense, 'id'>) => {
    const newExp = { ...input, id: Crypto.randomUUID() }; setExpenses(prev => [newExp, ...prev]);
    const netInfo = await NetInfo.fetch(); const payload = { id: newExp.id, date: newExp.date, concept: newExp.concept, amount: newExp.amount, category: newExp.category };
    if (netInfo.isConnected) { const { error } = await supabase.from('expenses').insert(payload); if (error) enqueueAction({ type: 'insert', table: 'expenses', payload }); } else { enqueueAction({ type: 'insert', table: 'expenses', payload }); }
  }, []);

  const value = useMemo(() => ({
    user, users, products, checkins, sales, classes, shifts, coachLogs, messages, routines, cancellationRequests, emailAlerts, promos, expenses, newsletters, addNewsletter, isLoaded, streakMilestone,
    login, loginWithUserId, logout, resetDemoData, renewMembership, purchaseMembership, updateSubscriptionContact, sendSubscriptionAlertEmail, deductStock, addProduct, updateProduct, deleteProduct, addClass, registerCheckIn, registerWorkCheckIn, registerCheckOut, isCurrentlyInside: (id: string) => { const l = checkins.filter(c => c.userId === id); return l[l.length - 1]?.type === 'in'; }, hasCheckedInToday: (id: string) => { const t = getLocalDateStr(); return checkins.some(c => c.userId === id && (c.type ?? 'in') === 'in' && (c.localDate === t || c.date.startsWith(t))); }, registerSale, requestCancellation, resolveCancellation, bookClass, registerUser, deleteUser, createAndSendPromo, claimPromoReward, setStreakForTest, toggleExercise, createRoutine, sendMessage, updateCashierSchedule, openCashierShift, closeCashierShift, updateAvatar, updateUserRole, updateBodyMetrics, dismissPromoNotification, dismissAllNotifications, addExpense, clearStreakMilestone,
  }), [user, users, products, checkins, sales, classes, shifts, coachLogs, messages, routines, cancellationRequests, emailAlerts, promos, expenses, newsletters, addNewsletter, isLoaded, streakMilestone, login, loginWithUserId, logout, resetDemoData, renewMembership, purchaseMembership, updateSubscriptionContact, sendSubscriptionAlertEmail, deductStock, addProduct, updateProduct, deleteProduct, addClass, registerCheckIn, registerWorkCheckIn, registerCheckOut, registerSale, requestCancellation, resolveCancellation, bookClass, registerUser, deleteUser, createAndSendPromo, claimPromoReward, setStreakForTest, toggleExercise, createRoutine, sendMessage, updateCashierSchedule, openCashierShift, closeCashierShift, updateAvatar, updateUserRole, updateBodyMetrics, dismissPromoNotification, dismissAllNotifications, addExpense, clearStreakMilestone]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return ctx;
};
