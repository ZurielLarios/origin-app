import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Switch, Modal, TextInput, Linking } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { getRoleLabel } from '../../lib/mockDatabase';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import CustomAlert from '../../components/CustomAlert';
import AvatarPicker from '../../components/AvatarPicker';

export default function AccountScreen() {
  const router = useRouter();
  const { user, logout, renewMembership, purchaseMembership, sendMessage, updateSubscriptionContact, updateBodyMetrics } = useAuth();
  
  const [notifs, setNotifs] = useState({ account: true, promos: true, newsletter: true });
  const [alertEmail, setAlertEmail] = useState('');
  const [expiryReminder, setExpiryReminder] = useState(true);
  const [receiptEmail, setReceiptEmail] = useState(true);
  const [daysBefore, setDaysBefore] = useState('5');
  
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');

  const [msgModalVisible, setMsgModalVisible] = useState(false);
  const [supportText, setSupportText] = useState('');
  const [alert, setAlert] = useState<{ visible: boolean; title: string; message: string; type: 'success' | 'error' }>({ visible: false, title: '', message: '', type: 'success' });

  useEffect(() => {
    if (user) {
      setNotifs(user.notifications || { account: true, promos: true, newsletter: true });
      setAlertEmail(user.email || '');
      setExpiryReminder(user.subscriptionAlerts?.expiryReminder ?? true);
      setReceiptEmail(user.subscriptionAlerts?.paymentReceiptEmail ?? true);
      setDaysBefore(String(user.subscriptionAlerts?.daysBeforeExpiry ?? 5));
      
      const metrics = user.bodyMetrics || [];
      if (metrics.length > 0) {
        setWeight(metrics[metrics.length - 1].weight.toString());
        setHeight(metrics[metrics.length - 1].height.toString());
      }
    }
  }, [user]);

  if (!user) return null;

  const hasMembership = user.membership?.plan !== 'Administración' && user.membership?.plan !== 'Coach' && user.membership?.plan !== 'N/A';
  const daysNum = Math.max(1, parseInt(daysBefore, 10) || 5);
  const currentMetrics = user.bodyMetrics || [];

  const handleSaveMetrics = () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return setAlert({ visible: true, title: 'Error', message: 'Ingresa valores válidos.', type: 'error' });
    updateBodyMetrics(user.id, w, h);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAlert({ visible: true, title: 'Métricas Guardadas', message: 'Tu progreso ha sido registrado.', type: 'success' });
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

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>MI CUENTA</Text>
        <Text style={styles.headerSubtitle}>ORIGIN TRAINING CLUB</Text>
      </View>

      <LinearGradient colors={['#1c1c1c', '#0a0a0a']} style={styles.profileCard}>
        <AvatarPicker user={user} size={80} />
        <View style={styles.profileInfo}>
          <Text style={styles.name}>{user.full_name}</Text>
          <Text style={styles.phone}>{user.phone}</Text>
          <View style={styles.badgeContainer}>
            <Text style={styles.roleText}>{getRoleLabel(user.role)} {user.isFounder ? '★' : ''}</Text>
          </View>
        </View>
      </LinearGradient>

      
      {!hasMembership && (
        <>
          <Text style={styles.sectionTitle}>ADQUIERE TU MEMBRESÍA</Text>
          <LinearGradient colors={['#111', '#0A0A0A']} style={styles.membershipCard}>
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Ionicons name="card-outline" size={40} color="#555" style={{ marginBottom: 10 }} />
              <Text style={{ color: '#FFF', fontSize: 16, fontWeight: 'bold', marginBottom: 5 }}>Aún no tienes un plan activo</Text>
              <Text style={{ color: '#888', fontSize: 12, textAlign: 'center', marginBottom: 15 }}>Puedes entrenar comprando una membresía. Elige la que más te convenga.</Text>
              
              <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#FFD700', padding: 12, borderRadius: 10, alignItems: 'center' }} onPress={() => purchaseMembership(user.id, 'Plan Mensual', 400, 30)}>
                  <Text style={{ color: '#000', fontWeight: 'bold', fontSize: 12 }}>Mensual $400</Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#333', padding: 12, borderRadius: 10, alignItems: 'center' }} onPress={() => purchaseMembership(user.id, 'Plan Quincenal', 240, 15)}>
                  <Text style={{ color: '#FFF', fontWeight: 'bold', fontSize: 12 }}>Quincenal $240</Text>
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </>
      )}

      {hasMembership && (
        <>
          <Text style={styles.sectionTitle}>MEMBRESÍA Y PROGRESO</Text>
          <LinearGradient colors={['#111', '#0A0A0A']} style={styles.membershipCard}>
            <View style={styles.membershipHeader}>
              <View>
                <Text style={styles.membershipPlan}>{user.membership.plan}</Text>
                <Text style={styles.membershipType}>{user.membership.type} · Racha: {user.streak || 0} días 🔥</Text>
              </View>
              <Ionicons name="diamond-outline" size={28} color="#FFD700" />
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={styles.label}>ESTADO</Text>
              <Text style={[styles.value, { color: user.subscription_status === 'Activa' ? '#4ADE80' : '#EF4444' }]}>{user.subscription_status.toUpperCase()}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>VENCE EL</Text>
              <Text style={styles.value}>{user.membership.expiry_date}</Text>
            </View>
            <TouchableOpacity activeOpacity={0.8} onPress={renewMembership.bind(null, user.id)}>
              <LinearGradient colors={['#FFD700', '#B8860B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.renewBtn}>
                <Text style={styles.renewBtnText}>RENOVAR +30 DÍAS</Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>

          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { marginTop: 0, marginLeft: 0 }]}>REGISTRO DE PESO Y ESTATURA</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 15 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Peso Actual (kg)</Text>
                <TextInput style={styles.input} keyboardType="numeric" value={weight} onChangeText={setWeight} placeholder="Ej. 75" placeholderTextColor="#555" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Estatura (cm)</Text>
                <TextInput style={styles.input} keyboardType="numeric" value={height} onChangeText={setHeight} placeholder="Ej. 175" placeholderTextColor="#555" />
              </View>
            </View>
            {currentMetrics.length > 0 && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15, backgroundColor: '#050505', padding: 10, borderRadius: 10 }}>
                <Text style={{ color: '#888', fontSize: 12 }}>Inicial: {currentMetrics[0].weight}kg</Text>
                <Text style={{ color: '#4ADE80', fontSize: 12, fontWeight: 'bold' }}>Actual: {currentMetrics[currentMetrics.length - 1].weight}kg</Text>
              </View>
            )}
            <TouchableOpacity style={styles.saveAlertsBtn} onPress={handleSaveMetrics}>
              <Text style={styles.saveAlertsText}>GUARDAR MÉTRICAS</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>ALERTAS POR CORREO</Text>
          <View style={styles.card}>
            <TextInput style={styles.input} placeholder="Correo para alertas" placeholderTextColor="#555" keyboardType="email-address" autoCapitalize="none" value={alertEmail} onChangeText={setAlertEmail} />
            <View style={styles.switchRow}><Text style={styles.switchLabel}>Aviso antes de vencer</Text><Switch value={expiryReminder} onValueChange={setExpiryReminder} trackColor={{ false: '#222', true: '#FFD700' }} /></View>
            <View style={styles.switchRow}><Text style={styles.switchLabel}>Comprobantes de pago</Text><Switch value={receiptEmail} onValueChange={setReceiptEmail} trackColor={{ false: '#222', true: '#FFD700' }} /></View>
            <TouchableOpacity style={styles.saveAlertsBtn} onPress={() => updateSubscriptionContact(user.id, alertEmail, { expiryReminder, paymentReceiptEmail: receiptEmail, daysBeforeExpiry: daysNum })}>
              <Text style={styles.saveAlertsText}>GUARDAR ALERTAS</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <Text style={styles.sectionTitle}>SÍGUENOS EN REDES</Text>
      <View style={styles.socialRow}>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('instagram://user?username=origintrainingclub', 'https://instagram.com/origintrainingclub')}><Ionicons name="logo-instagram" size={22} color="#E1306C" /></TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('fb://facewebmodal/f?href=https://www.facebook.com/origintrainingclub', 'https://facebook.com/origintrainingclub')}><Ionicons name="logo-facebook" size={22} color="#1877F2" /></TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('tiktok://', 'https://tiktok.com/@origin.training.c')}><Ionicons name="logo-tiktok" size={22} color="#FFF" /></TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} onPress={() => openSocialLink('whatsapp://send?phone=522722455756', 'https://wa.me/522722455756')}><Ionicons name="logo-whatsapp" size={22} color="#25D366" /></TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>SOPORTE</Text>
      {user.role === 'admin' && (
        <TouchableOpacity style={styles.outlineBtn} onPress={() => router.push('/support' as any)}>
          <Ionicons name="document-text-outline" size={20} color="#FFF" /><Text style={styles.outlineBtnText}>CONTRATO Y SOPORTE</Text>
        </TouchableOpacity>
      )}
      
      {user.role === 'admin' && (
        <TouchableOpacity style={[styles.outlineBtn, { borderColor: '#38BDF8' }]} onPress={() => Linking.openURL('https://wa.me/522463351677?text=Hola%20Praxify,%20necesito%20soporte%20t%C3%A9cnico%20con%20la%20app%20de%20ORIGIN.')}>
          <Ionicons name="logo-whatsapp" size={20} color="#38BDF8" />
          <Text style={[styles.outlineBtnText, { color: '#38BDF8' }]}>SOPORTE PRAXIFY</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.outlineBtn} onPress={() => setMsgModalVisible(true)}>
        <Ionicons name="chatbubble-ellipses-outline" size={20} color="#FFF" /><Text style={styles.outlineBtnText}>BUZÓN DE SUGERENCIAS</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Ionicons name="log-out-outline" size={22} color="#EF4444" /><Text style={styles.logoutText}>CERRAR SESIÓN</Text>
      </TouchableOpacity>

      <View style={{ height: 50 }} />

      <Modal visible={msgModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>BUZÓN DE SUGERENCIAS</Text>
            <TextInput style={styles.msgInput} placeholder="Escribe tu comentario..." placeholderTextColor="#555" multiline value={supportText} onChangeText={setSupportText} />
            <TouchableOpacity style={styles.sendMsgBtn} onPress={() => { sendMessage(supportText); setSupportText(''); setMsgModalVisible(false); setAlert({ visible: true, title: 'Enviado', message: 'Mensaje enviado.', type: 'success' }); }}>
              <Text style={styles.sendMsgText}>ENVIAR MENSAJE</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMsgModalVisible(false)} style={styles.cancelLink}><Text style={styles.cancelText}>Cancelar</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CustomAlert visible={alert.visible} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert(p => ({ ...p, visible: false }))} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 20 },
  headerContainer: { marginTop: 40, marginBottom: 25, alignItems: 'center' },
  headerTitle: { fontSize: 26, fontWeight: '900', color: '#FFF', letterSpacing: 4 },
  headerSubtitle: { fontSize: 10, color: '#FFD700', letterSpacing: 5, fontWeight: 'bold', marginTop: 5 },
  profileCard: { flexDirection: 'row', alignItems: 'center', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: '#222', marginBottom: 25 },
  profileInfo: { flex: 1, marginLeft: 20 },
  name: { fontSize: 22, fontWeight: '800', color: '#FFF', letterSpacing: 0.5 },
  phone: { fontSize: 14, color: '#777', marginTop: 4, letterSpacing: 1 },
  badgeContainer: { backgroundColor: 'rgba(255,215,0,0.1)', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginTop: 10, borderWidth: 1, borderColor: 'rgba(255,215,0,0.3)' },
  roleText: { color: '#FFD700', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  sectionTitle: { color: '#666', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 12, marginTop: 10, marginLeft: 5 },
  membershipCard: { padding: 24, borderRadius: 24, marginBottom: 20, borderWidth: 1, borderColor: '#333' },
  membershipHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 },
  membershipPlan: { color: '#FFF', fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  membershipType: { color: '#888', fontSize: 12, marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },
  divider: { height: 1, backgroundColor: '#222', marginVertical: 15 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  label: { color: '#777', fontSize: 11, fontWeight: 'bold', letterSpacing: 1 },
  value: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  renewBtn: { flexDirection: 'row', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  renewBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 14, letterSpacing: 1 },
  card: { backgroundColor: '#111', padding: 20, borderRadius: 20, marginBottom: 20, borderWidth: 1, borderColor: '#222' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  switchLabel: { color: '#DDD', fontSize: 14, fontWeight: '500' },
  input: { backgroundColor: '#050505', color: '#FFF', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#222', marginBottom: 10, fontSize: 14 },
  saveAlertsBtn: { backgroundColor: '#222', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 5 },
  saveAlertsText: { color: '#FFF', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  socialRow: { flexDirection: 'row', gap: 15, marginBottom: 20 },
  socialBtn: { backgroundColor: '#111', width: 45, height: 45, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#222' },
  outlineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: 'transparent', padding: 18, borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: '#333' },
  outlineBtnText: { color: '#FFF', fontWeight: '800', fontSize: 13, letterSpacing: 1 },
  logoutBtn: { flexDirection: 'row', backgroundColor: 'rgba(239,68,68,0.1)', padding: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  logoutText: { color: '#EF4444', fontWeight: '900', fontSize: 14, letterSpacing: 1 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#111', padding: 25, borderRadius: 24, borderWidth: 1, borderColor: '#333' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 20, textAlign: 'center', letterSpacing: 1 },
  msgInput: { backgroundColor: '#050505', color: '#FFF', padding: 16, borderRadius: 12, minHeight: 120, textAlignVertical: 'top', borderWidth: 1, borderColor: '#222', marginBottom: 16 },
  sendMsgBtn: { backgroundColor: '#FFD700', padding: 16, borderRadius: 12, alignItems: 'center' },
  sendMsgText: { color: '#0A0A0A', fontWeight: '900', fontSize: 15, letterSpacing: 1 },
  cancelLink: { marginTop: 20 },
  cancelText: { color: '#EF4444', textAlign: 'center', fontWeight: 'bold', fontSize: 14 },
});
