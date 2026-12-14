import { useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';

type Props = { visible: boolean; days: number; userName: string; onClose: () => void };

export default function StreakShareModal({ visible, days, userName, onClose }: Props) {
  const viewShotRef = useRef<any>(null);

  const handleShare = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const uri = await viewShotRef.current.capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { dialogTitle: 'Comparte tu racha en ORIGIN' });
      }
      onClose();
    } catch (e) {
      console.log('Error compartiendo:', e);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <ViewShot ref={viewShotRef} options={{ format: 'jpg', quality: 1.0 }} style={styles.shareCard}>
          <LinearGradient colors={['#1A1A1A', '#050505']} style={styles.gradientBg}>
            <Text style={styles.logo}>ORIGIN</Text>
            <Text style={styles.subtitle}>TRAINING CLUB</Text>
            
            <View style={styles.centerContent}>
              <Text style={styles.fireIcon}>🔥</Text>
              <Text style={styles.bigNumber}>{days}</Text>
              <Text style={styles.daysText}>DÍAS DE RACHA</Text>
            </View>

            <Text style={styles.userName}>¡{userName.split(' ')[0]} lo está logrando!</Text>
            <Text style={styles.hashtag}>#OriginTrainingClub</Text>
          </LinearGradient>
        </ViewShot>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
            <Ionicons name="share-social" size={20} color="#0A0A0A" />
            <Text style={styles.shareBtnText}>COMPARTIR EN HISTORIAS</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  shareCard: { width: '100%', aspectRatio: 9/16, maxHeight: '75%', borderRadius: 24, overflow: 'hidden' },
  gradientBg: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 40, borderWidth: 2, borderColor: '#FFD700', borderRadius: 24 },
  logo: { fontSize: 32, fontWeight: '900', color: '#FFF', letterSpacing: 5 },
  subtitle: { fontSize: 10, color: '#FFD700', letterSpacing: 4, fontWeight: 'bold', marginTop: -5 },
  centerContent: { alignItems: 'center' },
  fireIcon: { fontSize: 80, marginBottom: 10 },
  bigNumber: { fontSize: 120, fontWeight: '900', color: '#FFD700', lineHeight: 130 },
  daysText: { fontSize: 18, fontWeight: '900', color: '#FFF', letterSpacing: 3 },
  userName: { color: '#FFF', fontSize: 20, fontWeight: 'bold', textAlign: 'center', paddingHorizontal: 20 },
  hashtag: { color: '#666', fontSize: 12, marginTop: 10, fontWeight: 'bold' },
  actions: { width: '100%', marginTop: 30, alignItems: 'center', gap: 15 },
  shareBtn: { flexDirection: 'row', backgroundColor: '#FFD700', width: '100%', padding: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 10 },
  shareBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 15 },
  closeBtn: { padding: 10 },
  closeText: { color: '#EF4444', fontWeight: 'bold', fontSize: 16 },
});
