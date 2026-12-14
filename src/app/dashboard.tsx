import { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Dimensions } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { getLocalDateStr, getRoleLabel, UserRole, Expense } from '../../lib/mockDatabase';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { LineChart } from 'react-native-chart-kit';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import CustomAlert from '../../components/CustomAlert';
import CashiersView from '../../components/CashiersView';
import { getQueue } from '../../lib/syncQueue';

const screenWidth = Dimensions.get('window').width;

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'user', label: 'Socio' },
  { value: 'coach_caja', label: 'Coach/Caja' },
  { value: 'admin', label: 'Admin' },
];

type TabType = 'resumen' | 'usuarios' | 'operacion';

export default function DashboardScreen() {
  const router = useRouter();
  const {
    user, users, products, classes, sales, checkins, coachLogs, messages, cancellationRequests, emailAlerts, promos,
    registerUser, deleteUser, createAndSendPromo, addClass, resolveCancellation, sendSubscriptionAlertEmail,
    dismissPromoNotification, dismissAllNotifications, expenses, addExpense, resetDemoData, updateUserRole
  } = useAuth();

  const [activeTab, setActiveTab] = useState<TabType>('resumen');
  const [modalVisible, setModalVisible] = useState(false);
  const [classModalVisible, setClassModalVisible] = useState(false);
  const [cashiersModalVisible, setCashiersModalVisible] = useState(false);
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [selectedUserForRole, setSelectedUserForRole] = useState<any>(null);
  
  const [expenseConcept, setExpenseConcept] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncs, setPendingSyncs] = useState(0);
  const [alert, setAlert] = useState<{ visible: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' }>({ visible: false, title: '', message: '', type: 'success' });

  // Formularios
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [isFounderNew, setIsFounderNew] = useState(false);

  const [promoTitle, setPromoTitle] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoReward, setPromoReward] = useState('');
  const [promoCode, setPromoCode] = useState('');

  const [cTitle, setCTitle] = useState('');
  const [cTime, setCTime] = useState('');
  const [cInst, setCInst] = useState('');
  const [cCap, setCCap] = useState('');

  const todayStr = getLocalDateStr();

  useEffect(() => {
    getQueue().then(q => setPendingSyncs(q.length));
  }, [sales, checkins, expenses]);

  const metrics = useMemo(() => {
    const members = users.filter((u) => u.role === 'user');
    const active = members.filter((u) => u.subscription_status === 'Activa').length;
    const churnRate = members.length === 0 ? 0 : Math.round(((members.length - active) / members.length) * 100);
    
    const validSales = sales.filter((s) => s.status !== 'cancelled');
    const revenue = validSales.reduce((acc, sale) => acc + (Number(sale.total) || 0), 0);

    const todayCheckins = checkins.filter((c) => (c.type ?? 'in') === 'in' && (c.localDate === todayStr || c.date.startsWith(todayStr)));
    const uniqueVisitorsToday = new Set(todayCheckins.map((c) => c.userId)).size;
    const visitsBySales = todayCheckins.filter((c) => c.source === 'sale').length;

    const lastByUser = new Map<string, 'in' | 'out'>();
    for (const log of checkins) lastByUser.set(log.userId, log.type === 'out' ? 'out' : 'in');
    let insideNow = 0;
    lastByUser.forEach((state) => { if (state === 'in') insideNow++; });

    const byCashierMap = new Map<string, { name: string; total: number; count: number }>();
    for (const s of validSales) {
      const key = s.cashierId ?? 'caja';
      const current = byCashierMap.get(key) ?? { name: s.cashierName ?? 'Coach/Caja', total: 0, count: 0 };
      current.total += Number(s.total) || 0;
      current.count += 1;
      byCashierMap.set(key, current);
    }

    const coachSummary = users.filter((u) => u.role === 'coach_caja').map((coach) => {
      const logs = coachLogs.filter((l) => l.coachId === coach.id);
      const totalMinutes = logs.reduce((sum, l) => sum + (Number(l.minutesWorked) || 0), 0);
      return { coachId: coach.id, coachName: coach.full_name, sessionsCount: logs.length, timeLabel: `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`, isActive: logs.some((l) => l.active) };
    });

    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const chartLabels: string[] = [];
    const chartData: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dateStr = getLocalDateStr(d);
      chartLabels.push(days[d.getDay()]);
      const dayTotal = validSales.filter(s => s.date.startsWith(dateStr)).reduce((sum, s) => sum + Number(s.total), 0);
      chartData.push(dayTotal);
    }
    if (!chartData.some(v => v > 0)) { chartData[6] = 1; }

    return { activeUsers: active, churnRate, totalRevenue: revenue, validSales, uniqueVisitorsToday, visitsBySales, insideNow, salesByCashier: Array.from(byCashierMap.entries()).map(([id, data]) => ({ id, ...data })), coachSummary, chartData, chartLabels };
  }, [users, sales, checkins, coachLogs, todayStr]);

  const handleSync = () => {
    setIsSyncing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTimeout(() => {
      setIsSyncing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAlert({ visible: true, title: 'Nube Sincronizada', message: 'Todos los datos se han respaldado correctamente.', type: 'success' });
    }, 1500);
  };

  const handleResetData = () => {
    resetDemoData();
    setAlert({ visible: true, title: 'Sistema Restablecido', message: 'Los datos de prueba han sido eliminados.', type: 'success' });
  };

  const handleAddExpense = () => {
    const amt = parseFloat(expenseAmount);
    if (!expenseConcept.trim() || isNaN(amt) || amt <= 0) {
      return setAlert({ visible: true, title: 'Error', message: 'Ingresa concepto y monto válido.', type: 'error' });
    }
    addExpense({ date: getLocalDateStr(), concept: expenseConcept, amount: amt, category: 'Otros' });
    setExpenseConcept(''); setExpenseAmount(''); setExpenseModalVisible(false);
    setAlert({ visible: true, title: 'Gasto Registrado', message: 'Se ha descontado de las ganancias.', type: 'success' });
  };

  const handleBackupJSON = async () => {
    try {
      const backupData = {
        fecha_respaldo: new Date().toISOString(),
        usuarios: users,
        ventas: sales,
        productos: products,
        clases: classes,
        checkins: checkins,
        gastos: expenses
      };
      const fileUri = FileSystem.documentDirectory + `ORIGIN_BACKUP_${getLocalDateStr()}.json`;
      await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(backupData, null, 2), { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: 'Guardar Respaldo' });
      }
      setAlert({ visible: true, title: 'Respaldo Generado', message: 'Se ha creado el archivo JSON.', type: 'success' });
    } catch (e) {
      setAlert({ visible: true, title: 'Error', message: 'No se pudo generar el respaldo.', type: 'error' });
    }
  };

  const handleExportCSV = async () => {
    try {
      const header = "ID,Fecha,Metodo,Total,Cajero\n";
      const rows = sales.map(s => `${s.id},${s.date},${s.method},${s.total},${s.cashierName}`).join("\n");
      const fileUri = FileSystem.documentDirectory + "reporte_ventas.csv";
      await FileSystem.writeAsStringAsync(fileUri, header + rows, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(fileUri);
    } catch (e) {
      setAlert({ visible: true, title: 'Error', message: 'No se pudo exportar el archivo.', type: 'error' });
    }
  };

  const handleAddUser = () => {
    const cleanName = newName.trim(); const cleanPhone = newPhone.trim(); const cleanPin = newPin.trim();
    if (!cleanName || !cleanPhone || !cleanPin) return setAlert({ visible: true, title: 'Error', message: 'Llena todos los campos', type: 'error' });
    if (!/^\d{4}$/.test(cleanPin)) return setAlert({ visible: true, title: 'Error', message: 'El PIN debe tener 4 dígitos', type: 'error' });
    if (users.some((u) => u.phone === cleanPhone)) return setAlert({ visible: true, title: 'Error', message: 'Teléfono ya registrado', type: 'error' });

    const nextYear = new Date(); nextYear.setFullYear(nextYear.getFullYear() + 1);
    registerUser({
      full_name: cleanName, phone: cleanPhone, email: newEmail.trim() || `${cleanPhone}@origingym.mx`, pin: cleanPin,
      role: newRole, isFounder: newRole === 'user' ? isFounderNew : false,
      membership: { type: 'Mensual', plan: 'Básico', purchase_date: todayStr, expiry_date: getLocalDateStr(nextYear), includes: ['Gym'] },
      notifications: { account: true, promos: true, newsletter: true },
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setModalVisible(false); setNewName(''); setNewPhone(''); setNewEmail(''); setNewPin(''); setNewRole('user'); setIsFounderNew(false);
    setAlert({ visible: true, title: '¡Éxito!', message: `Usuario (${getRoleLabel(newRole)}) registrado`, type: 'success' });
  };

  const handleDeleteUser = (targetId: string) => {
    const res = deleteUser(targetId);
    setAlert({ visible: true, title: res.ok ? 'Usuario Eliminado' : 'Error', message: res.ok ? 'Eliminado.' : res.reason ?? 'Bloqueado.', type: res.ok ? 'success' : 'error' });
  };

  const handleSendPromo = async () => {
    if (!promoTitle.trim() || !promoMessage.trim()) return setAlert({ visible: true, title: 'Faltan datos', message: 'Escribe título y mensaje.', type: 'error' });
    const sent = await createAndSendPromo({ title: promoTitle, message: promoMessage, rewardText: promoReward || 'Regalo ORIGIN', code: promoCode || 'REGALO-VIP' });
    setPromoTitle(''); setPromoMessage(''); setPromoReward(''); setPromoCode('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAlert({ visible: true, title: 'Promo Enviada', message: `Código: ${sent.code}.`, type: 'success' });
  };

  const handleAddClass = () => {
    const parsedCap = parseInt(cCap, 10);
    if (!cTitle.trim() || !cTime.trim() || !cInst.trim() || Number.isNaN(parsedCap) || parsedCap <= 0) return setAlert({ visible: true, title: 'Error', message: 'Llena los campos válidos.', type: 'error' });
    addClass({ title: cTitle, time: cTime, instructor: cInst, capacity: parsedCap });
    setClassModalVisible(false); setCTitle(''); setCTime(''); setCInst(''); setCCap('');
    setAlert({ visible: true, title: '¡Éxito!', message: 'Clase creada.', type: 'success' });
  };

  if (user && user.role !== 'admin') return <View style={styles.restrictedContainer}><Ionicons name="lock-closed" size={40} color="#FFD700" /><Text style={styles.restrictedText}>Solo administradores.</Text></View>;

  const pendingCancellations = cancellationRequests.filter((r) => r.status === 'pending');
  const hasActiveNotifications = promos.some((p) => p.notificationId);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>DASHBOARD</Text>
          <Text style={styles.headerSub}>ORIGIN ADMIN</Text>
        </View>
        <TouchableOpacity style={styles.kioskBtn} onPress={() => router.push('/kiosk' as any)}>
          <Ionicons name="qr-code" size={24} color="#0A0A0A" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabContainer}>
        {(['resumen', 'usuarios', 'operacion'] as TabType[]).map((tab) => (
          <TouchableOpacity key={tab} style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        
        {activeTab === 'resumen' && (
          <>
            <LinearGradient colors={['rgba(255,215,0,0.15)', 'rgba(20,20,20,0.9)']} style={{ padding: 18, borderRadius: 15, borderWidth: 1, borderColor: '#FFD700', marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Ionicons name="sparkles" size={20} color="#FFD700" />
                <Text style={{ color: '#FFD700', fontSize: 12, fontWeight: '900', letterSpacing: 1 }}>ORIGIN AI - RECOMENDACIÓN</Text>
              </View>
              <Text style={{ color: '#FFF', fontSize: 14, lineHeight: 21, fontStyle: 'italic' }}>
                {metrics.churnRate > 30 ? `Abandono del ${metrics.churnRate}%. Recomiendo enviar cupón del 20% a socios vencidos.` : `Buen ritmo: $${metrics.totalRevenue} en ventas, ${metrics.uniqueVisitorsToday} socios hoy. Impulsa productos de tienda.`}
              </Text>
            </LinearGradient>

            <View style={styles.metricsGrid}>
              <LinearGradient colors={['#1A1A1A', '#0A0A0A']} style={styles.metricCard}>
                <Text style={styles.metricLabel}>INGRESOS</Text>
                <Text style={[styles.metricValue, { color: '#4ADE80' }]}>${metrics.totalRevenue}</Text>
              </LinearGradient>
              <LinearGradient colors={['#1A1A1A', '#0A0A0A']} style={styles.metricCard}>
                <Text style={styles.metricLabel}>GASTOS</Text>
                <Text style={[styles.metricValue, { color: '#EF4444' }]}>-${expenses.reduce((s, e) => s + e.amount, 0)}</Text>
              </LinearGradient>
            </View>

            <TouchableOpacity style={[styles.primaryBtn, { marginBottom: 10, backgroundColor: '#222' }]} onPress={() => setExpenseModalVisible(true)}>
              <Ionicons name="receipt" size={20} color="#FFD700" />
              <Text style={[styles.primaryBtnText, { color: '#FFD700' }]}>REGISTRAR UN GASTO</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.primaryBtn, { marginBottom: 20, backgroundColor: '#222' }]} onPress={handleSync} disabled={isSyncing}>
              <Ionicons name={isSyncing ? "cloud-upload" : "cloud-done"} size={20} color="#38BDF8" />
              <Text style={[styles.primaryBtnText, { color: '#38BDF8' }]}>{isSyncing ? 'SINCRONIZANDO...' : 'RESPALDAR EN LA NUBE'}</Text>
            </TouchableOpacity>

            <View style={styles.chartCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <View>
                  <Text style={styles.chartTotal}>${metrics.totalRevenue}</Text>
                  <Text style={styles.chartSub}>Ingresos Históricos</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: '#FFD700', fontWeight: '900', fontSize: 18 }}>{metrics.uniqueVisitorsToday}</Text>
                  <Text style={{ color: '#666', fontSize: 10 }}>Visitas Hoy</Text>
                </View>
              </View>
              <LineChart data={{ labels: metrics.chartLabels || [], datasets: [{ data: metrics.chartData || [] }] }} width={screenWidth - 70} height={180} chartConfig={{ backgroundColor: '#0A0A0A', backgroundGradientFrom: '#0A0A0A', backgroundGradientTo: '#0A0A0A', decimalPlaces: 0, color: (opacity = 1) => `rgba(255, 215, 0, ${opacity})`, labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity * 0.5})`, propsForDots: { r: '4', strokeWidth: '2', stroke: '#FFD700' } }} bezier style={{ marginVertical: 8, borderRadius: 16, marginLeft: -15 }} />
            </View>

            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 10, backgroundColor: '#222', borderWidth: 1, borderColor: '#444' }]} onPress={handleExportCSV}>
              <Ionicons name="download-outline" size={20} color="#FFF" />
              <Text style={[styles.primaryBtnText, { color: '#FFF' }]}>EXPORTAR VENTAS A CSV</Text>
            </TouchableOpacity>

            <Text style={styles.sectionTitle}>VENTAS POR COACH/CAJA</Text>
            {metrics.salesByCashier.length === 0 ? <Text style={styles.emptyText}>Sin ventas registradas.</Text> : (metrics.salesByCashier.map((row) => (<View key={row.id} style={styles.listRow}><Text style={styles.listText}>{row.name} ({row.count} ventas)</Text><Text style={styles.listAmount}>${row.total}</Text></View>)))}
          </>
        )}

        {activeTab === 'usuarios' && (
          <>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setModalVisible(true)}>
              <Ionicons name="person-add" size={20} color="#0A0A0A" />
              <Text style={styles.primaryBtnText}>REGISTRAR NUEVO USUARIO</Text>
            </TouchableOpacity>

            <Text style={styles.sectionTitle}>TIEMPO TRABAJADO (COACH/CAJA)</Text>
            {metrics.coachSummary.map((cs) => (<View key={cs.coachId} style={styles.listRow}><View><Text style={styles.listText}>{cs.coachName}</Text><Text style={styles.listSub}>{cs.isActive ? 'Sesión activa' : 'Jornada cerrada'}</Text></View><Text style={styles.listAmountBlue}>{cs.timeLabel}</Text></View>))}

            <Text style={styles.sectionTitle}>ADMINISTRADORES</Text>
            {users.filter(u => u.role === 'admin').map((u) => (
              <View key={u.id} style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listText}>{u.full_name}</Text>
                  <Text style={styles.listSub}>Tel: {u.phone} · PIN: ****</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity style={styles.editRoleBtn} onPress={() => { setSelectedUserForRole(u); setRoleModalVisible(true); }}>
                    <Ionicons name="shield-checkmark" size={18} color="#38BDF8" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteUser(u.id)}>
                    <Ionicons name="trash" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <Text style={styles.sectionTitle}>COACHES / CAJA</Text>
            {users.filter(u => u.role === 'coach_caja').map((u) => (
              <View key={u.id} style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listText}>{u.full_name}</Text>
                  <Text style={styles.listSub}>Tel: {u.phone} · PIN: ****</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity style={styles.editRoleBtn} onPress={() => { setSelectedUserForRole(u); setRoleModalVisible(true); }}>
                    <Ionicons name="shield-checkmark" size={18} color="#38BDF8" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteUser(u.id)}>
                    <Ionicons name="trash" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <Text style={styles.sectionTitle}>SOCIOS ({users.filter(u => u.role === 'user').length})</Text>
            {users.filter(u => u.role === 'user').map((u) => (
              <View key={u.id} style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listText}>{u.full_name}</Text>
                  <Text style={styles.listSub}>Tel: {u.phone} · PIN: ****</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity style={styles.editRoleBtn} onPress={() => { setSelectedUserForRole(u); setRoleModalVisible(true); }}>
                    <Ionicons name="shield-checkmark" size={18} color="#38BDF8" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteUser(u.id)}>
                    <Ionicons name="trash" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
                    </>
        )}

        {activeTab === 'operacion' && (
          <>
            {pendingSyncs > 0 && (<View style={{ backgroundColor: '#EF4444', padding: 10, borderRadius: 10, marginBottom: 15, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Ionicons name="cloud-offline" size={20} color="#FFF" /><Text style={{ color: '#FFF', fontWeight: 'bold', fontSize: 12 }}>Tienes {pendingSyncs} operación(es) pendiente(s) de subir a la nube.</Text></View>)}
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 }}>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1, marginRight: 10, backgroundColor: '#333' }]} onPress={() => setCashiersModalVisible(true)}><Text style={[styles.primaryBtnText, { color: '#FFF' }]}>CAJAS</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1, backgroundColor: '#333' }]} onPress={() => setClassModalVisible(true)}><Text style={[styles.primaryBtnText, { color: '#FFF' }]}>NUEVA CLASE</Text></TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>CANCELACIONES PENDIENTES ({pendingCancellations.length})</Text>
            {pendingCancellations.length === 0 ? <Text style={styles.emptyText}>No hay solicitudes pendientes.</Text> : (pendingCancellations.map((req) => (<View key={req.id} style={styles.alertBox}><Text style={styles.listText}>Venta #{req.saleId.slice(-6)} · ${req.saleTotal}</Text><Text style={styles.listSub}>Solicita: {req.requestedBy}</Text><View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}><TouchableOpacity style={[styles.smallActionBtn, { backgroundColor: '#4ADE80' }]} onPress={() => resolveCancellation(req.id, true)}><Text style={{ color: '#000', fontWeight: 'bold' }}>APROBAR</Text></TouchableOpacity><TouchableOpacity style={[styles.smallActionBtn, { backgroundColor: '#EF4444' }]} onPress={() => resolveCancellation(req.id, false)}><Text style={{ color: '#FFF', fontWeight: 'bold' }}>RECHAZAR</Text></TouchableOpacity></View></View>)))}

            <Text style={styles.sectionTitle}>BUZÓN DE SUGERENCIAS ({messages.length})</Text>
            {messages.length === 0 ? <Text style={styles.emptyText}>Sin mensajes.</Text> : (messages.map((m) => (<View key={m.id} style={styles.listRow}><Text style={styles.listText}><Text style={{ color: '#FFD700' }}>{m.userName}:</Text> {m.message}</Text></View>)))}

            <Text style={styles.sectionTitle}>HISTORIAL DE VENTAS</Text>
            {sales.length === 0 ? <Text style={styles.emptyText}>Sin ventas aún.</Text> : (sales.map((sale, idx) => (<View key={sale.id ?? idx} style={styles.listRow}><View style={{ flex: 1 }}><Text style={styles.listText}>{sale.date} · {sale.cashierName}</Text><Text style={styles.listSub}>{String(sale.method).toUpperCase()} {sale.status === 'cancelled' ? '[CANCELADA]' : ''}</Text></View><Text style={[styles.listAmount, sale.status === 'cancelled' && { color: '#EF4444' }]}>${sale.total}</Text></View>)))}

            <Text style={styles.sectionTitle}>RESPALDOS</Text>
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: '#222', borderWidth: 1, borderColor: '#444', marginBottom: 15 }]} onPress={handleBackupJSON}>
              <Ionicons name="cloud-download" size={20} color="#FFF" />
              <Text style={[styles.primaryBtnText, { color: '#FFF' }]}>DESCARGAR RESPALDO (JSON)</Text>
            </TouchableOpacity>

            <Text style={styles.sectionTitle}>PELIGRO</Text>
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1, borderColor: '#EF4444', marginBottom: 40 }]} onLongPress={handleResetData} delayLongPress={3000}>
              <Ionicons name="warning" size={20} color="#EF4444" />
              <Text style={[styles.primaryBtnText, { color: '#EF4444' }]}>MANTÉN PRESIONADO PARA RESETEAR</Text>
            </TouchableOpacity>
          </>
        )}

        {(activeTab === 'resumen' || activeTab === 'operacion') && (
          <View style={{ marginTop: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.sectionTitle}>PROMOS Y PUSH</Text>
              {hasActiveNotifications && (<TouchableOpacity onPress={() => dismissAllNotifications()} style={{ padding: 5 }}><Text style={{ color: '#EF4444', fontSize: 10, fontWeight: 'bold' }}>BORRAR TODAS</Text></TouchableOpacity>)}
            </View>
            <View style={styles.promoCard}>
              <TextInput style={styles.input} placeholder="Título de la promo" placeholderTextColor="#666" value={promoTitle} onChangeText={setPromoTitle} />
              <TextInput style={styles.input} placeholder="Mensaje gancho" placeholderTextColor="#666" value={promoMessage} onChangeText={setPromoMessage} />
              <TouchableOpacity style={styles.promoBtn} onPress={handleSendPromo}><Text style={styles.primaryBtnText}>ENVIAR NOTIFICACIÓN</Text></TouchableOpacity>
              {promos.map(pr => (<View key={pr.id} style={styles.promoItem}><Text style={{ color: '#FFF', fontSize: 13, flex: 1 }}>{pr.title}</Text>{pr.notificationId && (<TouchableOpacity onPress={() => dismissPromoNotification(pr.id)} style={{ padding: 5 }}><Ionicons name="notifications-off" size={18} color="#EF4444" /></TouchableOpacity>)}</View>))}
            </View>
          </View>
        )}

        <View style={{ height: 60 }} />
      </ScrollView>

      <Modal visible={expenseModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}><View style={styles.modalCard}>
          <Text style={styles.modalTitle}>REGISTRAR GASTO</Text>
          <TextInput style={styles.input} placeholder="Concepto (Ej. Pago de luz)" placeholderTextColor="#666" value={expenseConcept} onChangeText={setExpenseConcept} />
          <TextInput style={styles.input} placeholder="Monto ($)" placeholderTextColor="#666" keyboardType="numeric" value={expenseAmount} onChangeText={setExpenseAmount} />
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: '#EF4444' }]} onPress={handleAddExpense}><Text style={[styles.primaryBtnText, { color: '#FFF' }]}>GUARDAR GASTO</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setExpenseModalVisible(false)} style={{ marginTop: 15 }}><Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold' }}>Cancelar</Text></TouchableOpacity>
        </View></View>
      </Modal>

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalBg}><View style={styles.modalCard}>
          <Text style={styles.modalTitle}>NUEVO USUARIO</Text>
          <TextInput style={styles.input} placeholder="Nombre" placeholderTextColor="#666" value={newName} onChangeText={setNewName} />
          <TextInput style={styles.input} placeholder="Teléfono" placeholderTextColor="#666" keyboardType="phone-pad" value={newPhone} onChangeText={setNewPhone} />
          <TextInput style={styles.input} placeholder="PIN (4 dígitos)" placeholderTextColor="#666" keyboardType="numeric" maxLength={4} value={newPin} onChangeText={setNewPin} />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleAddUser}><Text style={styles.primaryBtnText}>GUARDAR</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setModalVisible(false)} style={{ marginTop: 15 }}><Text style={{ color: '#EF4444', textAlign: 'center' }}>Cancelar</Text></TouchableOpacity>
        </View></View>
      </Modal>

      <Modal visible={classModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}><View style={styles.modalCard}>
          <Text style={styles.modalTitle}>NUEVA CLASE</Text>
          <TextInput style={styles.input} placeholder="Nombre" placeholderTextColor="#666" value={cTitle} onChangeText={setCTitle} />
          <TextInput style={styles.input} placeholder="Horario" placeholderTextColor="#666" value={cTime} onChangeText={setCTime} />
          <TextInput style={styles.input} placeholder="Instructor" placeholderTextColor="#666" value={cInst} onChangeText={setCInst} />
          <TextInput style={styles.input} placeholder="Cupo" placeholderTextColor="#666" keyboardType="numeric" value={cCap} onChangeText={setCCap} />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleAddClass}><Text style={styles.primaryBtnText}>CREAR</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setClassModalVisible(false)} style={{ marginTop: 15 }}><Text style={{ color: '#EF4444', textAlign: 'center' }}>Cancelar</Text></TouchableOpacity>
        </View></View>
      </Modal>

      <Modal visible={cashiersModalVisible} animationType="slide">
        <View style={styles.root}>
          <View style={styles.header}><Text style={styles.headerTitle}>CAJAS</Text><TouchableOpacity onPress={() => setCashiersModalVisible(false)}><Ionicons name="close" size={28} color="#FFF" /></TouchableOpacity></View>
          <CashiersView />
        </View>
      </Modal>

      
      <Modal visible={roleModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>CAMBIAR ROL DE USUARIO</Text>
            <Text style={{ color: '#FFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 }}>{selectedUserForRole?.full_name}</Text>
            
            {(['admin', 'coach_caja', 'user'] as UserRole[]).map((role) => (
              <TouchableOpacity 
                key={role}
                style={[styles.primaryBtn, { backgroundColor: selectedUserForRole?.role === role ? '#FFD700' : '#222', marginBottom: 10 }]}
                onPress={() => {
                  updateUserRole(selectedUserForRole.id, role);
                  setRoleModalVisible(false);
                  setAlert({ visible: true, title: 'Rol Actualizado', message: `Ahora es ${getRoleLabel(role)}`, type: 'success' });
                }}
              >
                <Text style={[styles.primaryBtnText, { color: selectedUserForRole?.role === role ? '#000' : '#FFF' }]}>{getRoleLabel(role)}</Text>
              </TouchableOpacity>
            ))}
            
            <TouchableOpacity onPress={() => setRoleModalVisible(false)} style={{ marginTop: 15 }}>
              <Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold' }}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CustomAlert visible={alert.visible} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert(p => ({ ...p, visible: false }))} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050505' },
  restrictedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  restrictedText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginTop: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: '#FFF', letterSpacing: 2 },
  headerSub: { fontSize: 10, color: '#FFD700', letterSpacing: 4, fontWeight: 'bold' },
  kioskBtn: { backgroundColor: '#FFD700', padding: 12, borderRadius: 14 },
  tabContainer: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 10, gap: 10 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive: { borderBottomColor: '#FFD700' },
  tabText: { color: '#666', fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  tabTextActive: { color: '#FFD700' },
  content: { flex: 1, paddingHorizontal: 20 },
  metricsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  metricCard: { width: '48%', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#222' },
  metricLabel: { color: '#666', fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
  metricValue: { color: '#FFF', fontSize: 28, fontWeight: '900', marginTop: 5 },
  chartCard: { backgroundColor: '#0F0F0F', padding: 15, borderRadius: 20, borderWidth: 1, borderColor: '#222', marginBottom: 20 },
  chartTotal: { color: '#FFF', fontSize: 24, fontWeight: '900' },
  chartSub: { color: '#666', fontSize: 12 },
  sectionTitle: { color: '#666', fontSize: 11, fontWeight: 'bold', letterSpacing: 2, marginTop: 15, marginBottom: 10 },
  emptyText: { color: '#444', fontStyle: 'italic', marginBottom: 10 },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111', padding: 15, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#1A1A1A' },
  listText: { color: '#FFF', fontSize: 13, fontWeight: 'bold' },
  listSub: { color: '#666', fontSize: 11, marginTop: 3 },
  listAmount: { color: '#4ADE80', fontSize: 15, fontWeight: '900' },
  listAmountBlue: { color: '#38BDF8', fontSize: 14, fontWeight: '900' },
  deleteBtn: { padding: 8, backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: 8 },
  editRoleBtn: { padding: 8, backgroundColor: 'rgba(56,189,248,0.1)', borderRadius: 8 },
  primaryBtn: { flexDirection: 'row', backgroundColor: '#FFD700', padding: 15, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 13 },
  alertBox: { backgroundColor: 'rgba(239,68,68,0.1)', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  smallActionBtn: { paddingVertical: 8, paddingHorizontal: 15, borderRadius: 8, alignItems: 'center' },
  promoCard: { backgroundColor: '#111', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#222' },
  input: { backgroundColor: '#050505', color: '#FFF', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#222', marginBottom: 10 },
  promoBtn: { backgroundColor: '#4ADE80', padding: 12, borderRadius: 10, alignItems: 'center', marginBottom: 15 },
  promoItem: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#222', paddingTop: 10, marginTop: 5 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#111', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 15, textAlign: 'center' },
});
