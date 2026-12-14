import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import CustomAlert from '../../components/CustomAlert';

export default function ScannerScreen() {
  const router = useRouter();
  const { user, registerCheckIn, hasCheckedInToday } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });

  if (!permission) return <View style={styles.container} />;
  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Necesitamos permiso de cámara para escanear.</Text>
        <TouchableOpacity style={styles.btn} onPress={requestPermission}>
          <Text style={styles.btnText}>DAR PERMISO</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (scanned || !user) return;
    setScanned(true);

    if (data.startsWith('ORIGIN-GYM-ENTRADA|')) {
      const parts = data.split('|');
      const qrTime = parseInt(parts[1], 10);
      const now = Math.floor(Date.now() / 30000);

      if (Math.abs(now - qrTime) <= 1) {
        if (hasCheckedInToday(user.id)) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          setAlert({ visible: true, title: 'Ya registrado', message: 'Ya has registrado tu entrada hoy.', type: 'warning' });
        } else {
          registerCheckIn(user.id, 'qr');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setAlert({ visible: true, title: '¡Bienvenido!', message: `Entrada registrada a las ${new Date().toLocaleTimeString()}`, type: 'success' });
        }
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setAlert({ visible: true, title: 'QR Expirado', message: 'El código es muy viejo. Escanea el QR actual de la tablet.', type: 'error' });
      }
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setAlert({ visible: true, title: 'QR Inválido', message: 'Este no es un código de ORIGIN.', type: 'error' });
    }
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      />
      
      <View style={styles.overlay}>
        <View style={styles.scanFrame} />
        <Text style={styles.hint}>Apunta al código QR de la entrada</Text>
      </View>

      <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
        <Ionicons name="close-circle" size={40} color="#FFF" />
      </TouchableOpacity>

      <CustomAlert
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => {
          setAlert((p) => ({ ...p, visible: false }));
          if (alert.type === 'success') router.back();
          else setScanned(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  scanFrame: { width: 250, height: 250, borderWidth: 2, borderColor: '#FFD700', borderRadius: 20, backgroundColor: 'transparent' },
  hint: { color: '#FFF', marginTop: 20, fontSize: 16, fontWeight: 'bold' },
  closeBtn: { position: 'absolute', top: 40, right: 20 },
  text: { color: '#FFF', textAlign: 'center', marginBottom: 20 },
  btn: { backgroundColor: '#FFD700', padding: 15, borderRadius: 10 },
  btnText: { color: '#0A0A0A', fontWeight: '900' },
});
