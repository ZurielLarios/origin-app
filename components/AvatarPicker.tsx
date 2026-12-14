import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { User } from '../lib/mockDatabase';

type Props = { user: User; size?: number };

export default function AvatarPicker({ user, size = 80 }: Props) {
  const { updateAvatar } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  // Lógica para el borde según el plan
  const getRingStyle = () => {
    if (user.role === 'admin' || user.isFounder || user.membership?.plan === 'Plan Élite') {
      return { borderColor: '#FFD700', borderWidth: 3, shadowColor: '#FFD700', shadowOpacity: 0.6, shadowRadius: 10 };
    }
    if (user.role === 'coach_caja') {
      return { borderColor: '#4ADE80', borderWidth: 2 };
    }
    return { borderColor: '#888', borderWidth: 2 }; // Plan básico
  };

  const pickFromLibrary = async () => {
    try {
      setBusy(true);
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permiso denegado', 'Necesitas dar acceso a tus fotos.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        await updateAvatar(user.id, result.assets[0].uri);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } finally {
      setBusy(false);
      setModalVisible(false);
    }
  };

  const takePhoto = async () => {
    try {
      setBusy(true);
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permiso denegado', 'Necesitas dar acceso a la cámara.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        await updateAvatar(user.id, result.assets[0].uri);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } finally {
      setBusy(false);
      setModalVisible(false);
    }
  };

  const removePhoto = async () => {
    try {
      setBusy(true);
      await updateAvatar(user.id, null);
    } finally {
      setBusy(false);
      setModalVisible(false);
    }
  };

  return (
    <>
      <TouchableOpacity onPress={() => setModalVisible(true)} disabled={busy} activeOpacity={0.8}>
        <View style={[styles.avatarRing, getRingStyle(), { width: size + 8, height: size + 8, borderRadius: (size + 8) / 2 }]}>
          <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
            {user.avatarUri ? (
              <Image source={{ uri: user.avatarUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
            ) : (
              <Ionicons name="person" size={size * 0.6} color="#0A0A0A" />
            )}
          </View>
          <View style={styles.editBadge}>
            <Ionicons name="camera" size={14} color="#0A0A0A" />
          </View>
        </View>
      </TouchableOpacity>

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>FOTO DE PERFIL</Text>
            <TouchableOpacity style={styles.option} onPress={pickFromLibrary}>
              <Ionicons name="images" size={22} color="#FFD700" />
              <Text style={styles.optionText}>Elegir de la galería</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.option} onPress={takePhoto}>
              <Ionicons name="camera" size={22} color="#FFD700" />
              <Text style={styles.optionText}>Tomar una foto</Text>
            </TouchableOpacity>
            {user.avatarUri && (
              <TouchableOpacity style={styles.option} onPress={removePhoto}>
                <Ionicons name="trash" size={22} color="#EF4444" />
                <Text style={[styles.optionText, { color: '#EF4444' }]}>Quitar foto</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.cancelLink}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  avatarRing: { justifyContent: 'center', alignItems: 'center', elevation: 5 },
  avatar: { backgroundColor: '#FFD700', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  editBadge: {
    position: 'absolute', right: 0, bottom: 0, width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#0A0A0A'
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#141414', padding: 24, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 20, textAlign: 'center', letterSpacing: 1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: '#0A0A0A', borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  optionText: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  cancelLink: { marginTop: 10 },
  cancelText: { color: '#EF4444', textAlign: 'center', fontWeight: 'bold', fontSize: 15 },
});
