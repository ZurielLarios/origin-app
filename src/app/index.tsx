import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Linking, Image, TextInput } from 'react-native';
import { useAuth, getActiveShiftForCashier } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import CustomAlert from '../../components/CustomAlert';
import CashiersView from '../../components/CashiersView';

export default function HomeScreen() {
  const { user, shifts, coachLogs, registerCheckIn, registerWorkCheckIn, hasCheckedInToday, openCashierShift, closeCashierShift, streakMilestone, clearStreakMilestone } = useAuth();
  const router = useRouter();
  
  const [modalVisible, setModalVisible] = useState(false);
  const [cashierModalVisible, setCashierModalVisible] = useState(false);
  const [shiftModalVisible, setShiftModalVisible] = useState(false);
  
  const [scanned, setScanned] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });
  
  const [cashAmount, setCashAmount] = useState('500');
  const activeShift = user ? getActiveShiftForCashier(shifts, user.id) : undefined;
  const isWorking = coachLogs.some(l => l.coachId === user?.id && l.active);
  const hasMembership = user?.membership?.plan !== 'N/A' && user?.membership?.plan !== 'Coach';

  if (!user) return null;

  const openCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return setAlert({ visible: true, title: 'Permiso Denegado', message: 'Ve a ajustes.', type: 'error' });
    }
    setScanned(false); setModalVisible(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (scanned) return; setScanned(true);
    if (data === 'ORIGIN-STATIC-QR') {
      if (hasCheckedInToday(user.id)) setAlert({ visible: true, title: 'Ya registrado', message: 'Ya registraste tu entrada hoy.', type: 'warning' });
      else {
        registerCheckIn(user.id, 'qr');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setAlert({ visible: true, title: '¡Bienvenido!', message: 'Entrada registrada.', type: 'success' });
      }
    } else setAlert({ visible: true, title: 'QR Inválido', message: 'Este no es el código de ORIGIN.', type: 'error' });
  };

  const openSocialLink = async (appUrl: string, webUrl: string) => {
    try {
      const supported = await Linking.canOpenURL(appUrl);
      if (supported) await Linking.openURL(appUrl);
      else await Linking.openURL(webUrl);
    } catch {
      await Linking.openURL(webUrl);
    }
  };

  const handleWorkCheck = async () => {
    await registerWorkCheckIn(user.id, isWorking ? 'out' : 'in');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAlert({ visible: true, title: isWorking ? 'Salida Laboral' : 'Entrada Laboral', message: 'Registro guardado.', type: 'success' });
  };

  const handleShiftAction = () => {
    const amount = parseFloat(cashAmount);
    if (isNaN(amount) || amount < 0) return setAlert({ visible: true, title: 'Error', message: 'Ingresa un monto válido.', type: 'error' });
    if (activeShift) {
      closeCashierShift(user.id, amount);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAlert({ visible: true, title: 'Turno Cerrado', message: `Caja cerrada con $${amount}`, type: 'success' });
    } else {
      openCashierShift(user.id, amount);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAlert({ visible: true, title: 'Turno Abierto', message: `Caja abierta con $${amount}`, type: 'success' });
    }
    setShiftModalVisible(false);
  };

  const expectedCash = activeShift ? (Number(activeShift.openingCash) + Number(activeShift.cashCollected)) : 0;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hola, {user.full_name.split(' ')[0]}</Text>
          <Text style={styles.subGreeting}>{user.role === 'admin' ? 'ADMINISTRADOR' : user.role === 'coach_caja' ? 'COACH / CAJA' : 'ORIGIN TRAINING CLUB'}</Text>
        </View>
        <TouchableOpacity onPress={() => router.navigate('/account')} style={styles.avatarMini}>
           <Ionicons name="person" size={20} color="#0A0A0A" />
        </TouchableOpacity>
      </View>

      <View style={{ gap: 10, marginBottom: 30 }}>
        {hasMembership && (
          <TouchableOpacity style={styles.scanBtn} onPress={openCamera}>
            <LinearGradient colors={['#FFD700', '#B8860B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.scanBtnGradient}>
              <Ionicons name="qr-code-outline" size={24} color="#0A0A0A" />
              <Text style={styles.scanBtnText}>ENTRADA AL GYM (QR)</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
        {(user.role === 'admin' || user.role === 'coach_caja') && (
          <TouchableOpacity style={styles.scanBtn} onPress={handleWorkCheck}>
            <LinearGradient colors={isWorking ? ['#EF4444', '#991B1B'] : ['#38BDF8', '#0284C7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.scanBtnGradient}>
              <Ionicons name={isWorking ? "log-out-outline" : "briefcase-outline"} size={24} color="#FFF" />
              <Text style={[styles.scanBtnText, { color: '#FFF' }]}>{isWorking ? 'REGISTRAR SALIDA LABORAL' : 'REGISTRAR ENTRADA LABORAL'}</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>

      {hasMembership && (
        <LinearGradient colors={['#1A1A1A', '#0A0A0A']} style={styles.progressCard}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressTitle}>TU RACHA ACTUAL</Text>
            <Text style={styles.streakNumber}>{user.streak || 0} <Text style={styles.streakText}>días</Text></Text>
            <Text style={styles.progressSub}>
              {user.streak === 0 || user.streak === undefined ? '¡Comienza hoy tu racha en el gym!' : '¡Sigue así, no la pierdas!'}
            </Text>
          </View>
          <View style={styles.circleProgress}>
            <Ionicons name="flame" size={40} color={user.streak > 0 ? "#FFD700" : "#555"} />
          </View>
        </LinearGradient>
      )}

      <Text style={styles.sectionTitle}>ACCIONES RÁPIDAS</Text>
      <View style={styles.grid}>
        {user.role === 'admin' && (
          <>
            <TouchableOpacity style={styles.moduleCard} onPress={() => router.navigate('/dashboard')}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(255,215,0,0.1)' }]}>
                <Ionicons name="bar-chart" size={28} color="#FFD700" />
              </View>
              <Text style={styles.moduleTitle}>Dashboard</Text>
              <Text style={styles.moduleDesc}>Métricas y ventas</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moduleCard} onPress={() => router.navigate('/dashboard')}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(239,68,68,0.1)' }]}>
                <Ionicons name="notifications" size={28} color="#EF4444" />
              </View>
              <Text style={styles.moduleTitle}>Promos</Text>
              <Text style={styles.moduleDesc}>Enviar notificación</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moduleCard} onPress={() => setCashierModalVisible(true)}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(74,222,128,0.1)' }]}>
                <Ionicons name="cash" size={28} color="#4ADE80" />
              </View>
              <Text style={styles.moduleTitle}>Cajas</Text>
              <Text style={styles.moduleDesc}>Gestión de turnos</Text>
            </TouchableOpacity>
          </>
        )}
        
        {user.role === 'coach_caja' && (
          <>
            <TouchableOpacity 
              style={[styles.moduleCard, { width: '100%', borderColor: activeShift ? '#4ADE80' : '#222' }]} 
              onPress={() => {
                setCashAmount(activeShift ? expectedCash.toString() : '500');
                setShiftModalVisible(true);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.iconBox, { backgroundColor: activeShift ? 'rgba(74,222,128,0.1)' : 'rgba(255,215,0,0.1)', marginBottom: 0 }]}>
                    <Ionicons name="cash" size={24} color={activeShift ? '#4ADE80' : '#FFD700'} />
                  </View>
                  <View>
                    <Text style={styles.moduleTitle}>Mi Caja {activeShift ? '(ABIERTA)' : '(CERRADA)'}</Text>
                    <Text style={styles.moduleDesc}>Toca para {activeShift ? 'cerrar turno' : 'abrir turno'}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#666" />
              </View>

              {activeShift && (
                <View style={{ backgroundColor: '#050505', padding: 12, borderRadius: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View>
                    <Text style={{ color: '#666', fontSize: 10, fontWeight: 'bold' }}>INICIO</Text>
                    <Text style={{ color: '#FFF', fontSize: 13, fontWeight: 'bold' }}>{activeShift.clockIn} hrs</Text>
                  </View>
                  <View>
                    <Text style={{ color: '#666', fontSize: 10, fontWeight: 'bold' }}>FONDO</Text>
                    <Text style={{ color: '#FFF', fontSize: 13, fontWeight: 'bold' }}>${activeShift.openingCash}</Text>
                  </View>
                  <View>
                    <Text style={{ color: '#666', fontSize: 10, fontWeight: 'bold' }}>EFECTIVO</Text>
                    <Text style={{ color: '#4ADE80', fontSize: 13, fontWeight: 'bold' }}>${activeShift.cashCollected}</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.moduleCard} onPress={() => router.navigate('/routine')}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(255,215,0,0.1)' }]}>
                <Ionicons name="barbell" size={28} color="#FFD700" />
              </View>
              <Text style={styles.moduleTitle}>Rutinas</Text>
              <Text style={styles.moduleDesc}>Asignar a socios</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moduleCard} onPress={() => router.navigate('/classes')}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(56,189,248,0.1)' }]}>
                <Ionicons name="calendar" size={28} color="#38BDF8" />
              </View>
              <Text style={styles.moduleTitle}>Clases</Text>
              <Text style={styles.moduleDesc}>Ver horarios</Text>
            </TouchableOpacity>
          </>
        )}
        
        {user.role === 'user' && (
          <>
            <TouchableOpacity style={styles.moduleCard} onPress={() => router.navigate('/routine')}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(255,215,0,0.1)' }]}>
                <Ionicons name="barbell" size={28} color="#FFD700" />
              </View>
              <Text style={styles.moduleTitle}>Mi Rutina</Text>
              <Text style={styles.moduleDesc}>Ejercicios de hoy</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moduleCard} onPress={() => router.navigate('/classes')}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(56,189,248,0.1)' }]}>
                <Ionicons name="calendar" size={28} color="#38BDF8" />
              </View>
              <Text style={styles.moduleTitle}>Clases</Text>
              <Text style={styles.moduleDesc}>Reservar lugar</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 30 }]}>SÍGUENOS EN REDES</Text>
      <View style={styles.socialRow}>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('instagram://user?username=origintrainingclub', 'https://instagram.com/origintrainingclub')}>
          <Ionicons name="logo-instagram" size={24} color="#E1306C" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('fb://facewebmodal/f?href=https://www.facebook.com/origintrainingclub', 'https://facebook.com/origintrainingclub')}>
          <Ionicons name="logo-facebook" size={24} color="#1877F2" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('tiktok://', 'https://tiktok.com/@origin.training.c')}>
          <Ionicons name="logo-tiktok" size={24} color="#FFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('whatsapp://send?phone=522722455756', 'https://wa.me/522722455756')}>
          <Ionicons name="logo-whatsapp" size={24} color="#25D366" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity 
        style={styles.igCard} 
        activeOpacity={0.9}
        onPress={() => openSocialLink('instagram://user?username=origintrainingclub', 'https://instagram.com/origintrainingclub')}
      >
        <View style={styles.igHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.igAvatar}><Text style={{ color: '#FFD700', fontWeight: 'bold' }}>OT</Text></View>
            <View>
              <Text style={{ color: '#FFF', fontWeight: 'bold', fontSize: 14 }}>origintrainingclub</Text>
              <Text style={{ color: '#666', fontSize: 12 }}>Ver perfil en Instagram</Text>
            </View>
          </View>
          <Ionicons name="logo-instagram" size={24} color="#E1306C" />
        </View>
        
        <Image 
          source={{ uri: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600' }} 
          style={{ width: '100%', height: 200 }} 
        />
        
        <View style={{ padding: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: '#FFF', fontSize: 13 }}>¡Síguenos para ver nuestras promos y eventos!</Text>
          <Ionicons name="chevron-forward" size={20} color="#666" />
        </View>
      </TouchableOpacity>

      <View style={{ height: 60 }} />

      <Modal visible={modalVisible} animationType="slide">
        <View style={styles.cameraContainer}>
          {permission?.granted && <CameraView style={StyleSheet.absoluteFill} facing="back" onBarcodeScanned={scanned ? undefined : handleBarCodeScanned} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} />}
          <View style={styles.overlay}><View style={styles.scanFrame} /><Text style={styles.hint}>Apunta al código QR</Text></View>
          <TouchableOpacity style={styles.closeCamBtn} onPress={() => setModalVisible(false)}><Ionicons name="close-circle" size={40} color="#FFF" /></TouchableOpacity>
        </View>
      </Modal>

      <Modal visible={cashierModalVisible} animationType="slide">
        <View style={{ flex: 1, backgroundColor: '#050505' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50 }}>
            <Text style={{ color: '#FFF', fontSize: 24, fontWeight: '900' }}>GESTIÓN DE CAJAS</Text>
            <TouchableOpacity onPress={() => setCashierModalVisible(false)}><Ionicons name="close" size={28} color="#FFF" /></TouchableOpacity>
          </View>
          <CashiersView />
        </View>
      </Modal>

      <Modal visible={shiftModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{activeShift ? 'CERRAR TURNO DE CAJA' : 'ABRIR TURNO DE CAJA'}</Text>
            {activeShift && (
              <View style={{ marginBottom: 15 }}>
                <Text style={{ color: '#888', fontSize: 12, textAlign: 'center', marginBottom: 5 }}>Fondo inicial: ${activeShift.openingCash} | Ventas: ${activeShift.cashCollected}</Text>
                <Text style={{ color: '#4ADE80', fontSize: 14, fontWeight: 'bold', textAlign: 'center' }}>Efectivo esperado: ${expectedCash}</Text>
              </View>
            )}
            <Text style={{ color: '#FFF', marginBottom: 8, fontSize: 13 }}>{activeShift ? 'Ingresa el efectivo final en caja:' : 'Ingresa el fondo inicial (cambio):'}</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={cashAmount} onChangeText={setCashAmount} placeholder="Ej. 500" placeholderTextColor="#666" />
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: activeShift ? '#EF4444' : '#4ADE80' }]} onPress={handleShiftAction}>
              <Text style={[styles.primaryBtnText, { color: activeShift ? '#FFF' : '#0A0A0A' }]}>{activeShift ? 'CONFIRMAR CIERRE' : 'CONFIRMAR APERTURA'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShiftModalVisible(false)} style={{ marginTop: 15 }}>
              <Text style={{ color: '#666', textAlign: 'center', fontWeight: 'bold' }}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CustomAlert visible={alert.visible} title={alert.title} message={alert.message} type={alert.type} onClose={() => { setAlert((p) => ({ ...p, visible: false })); if (alert.type === 'success' && modalVisible) setModalVisible(false); else if (modalVisible) setScanned(false); }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 50, marginBottom: 30 },
  greeting: { fontSize: 26, fontWeight: '900', color: '#FFF' },
  subGreeting: { fontSize: 11, color: '#FFD700', letterSpacing: 2, fontWeight: 'bold', marginTop: 4 },
  avatarMini: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: '#FFD700', justifyContent: 'center', alignItems: 'center' },
  scanBtn: { borderRadius: 16, overflow: 'hidden' },
  scanBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, gap: 10 },
  scanBtnText: { color: '#0A0A0A', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  
  progressCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderRadius: 24, borderWidth: 1, borderColor: '#222', marginBottom: 20 },
  progressInfo: { flex: 1 },
  progressTitle: { color: '#FFD700', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  streakNumber: { color: '#FFF', fontSize: 36, fontWeight: '900', marginVertical: 5 },
  streakText: { fontSize: 16, color: '#666' },
  progressSub: { color: '#4ADE80', fontSize: 12, fontWeight: 'bold' },
  circleProgress: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,215,0,0.05)', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#FFD700' },
  
  sectionTitle: { color: '#666', fontSize: 12, fontWeight: 'bold', letterSpacing: 2, marginBottom: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 15 },
  moduleCard: { width: '48%', backgroundColor: '#111', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#222' },
  iconBox: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  moduleTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 5 },
  moduleDesc: { color: '#666', fontSize: 11 },
  
  socialRow: { flexDirection: 'row', gap: 15, marginBottom: 20 },
  socialBtn: { backgroundColor: '#111', width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#222' },
  igCard: { backgroundColor: '#111', borderRadius: 20, borderWidth: 1, borderColor: '#222', overflow: 'hidden' },
  igHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 },
  igAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#222', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#FFD700' },
  
  cameraContainer: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  scanFrame: { width: 250, height: 250, borderWidth: 2, borderColor: '#FFD700', borderRadius: 20, backgroundColor: 'transparent' },
  hint: { color: '#FFF', marginTop: 20, fontSize: 16, fontWeight: 'bold' },
  closeCamBtn: { position: 'absolute', top: 40, right: 20 },
  
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#111', padding: 24, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 20, textAlign: 'center', letterSpacing: 1 },
  input: { backgroundColor: '#050505', color: '#FFF', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#222', marginBottom: 20, fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  primaryBtn: { padding: 16, borderRadius: 12, alignItems: 'center' },
  primaryBtnText: { fontWeight: '900', fontSize: 15 },
});
