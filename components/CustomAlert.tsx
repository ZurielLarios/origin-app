import { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function CustomAlert({ visible, title, message, type = 'info', onClose }: any) {
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    }
  }, [visible]);

  const getIcon = () => {
    switch (type) {
      case 'success': return { name: 'checkmark-circle', color: '#4ADE80' };
      case 'error': return { name: 'alert-circle', color: '#EF4444' };
      case 'warning': return { name: 'warning', color: '#F59E0B' };
      default: return { name: 'information-circle', color: '#FFD700' };
    }
  };

  const icon = getIcon();

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <Animated.View style={[styles.alertBox, { transform: [{ scale: scaleAnim }] }]}>
          <Ionicons name={icon.name as any} size={50} color={icon.color} style={{ marginBottom: 15 }} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <TouchableOpacity style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>ENTENDIDO</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertBox: { backgroundColor: '#141414', width: '100%', maxWidth: 340, padding: 25, borderRadius: 20, borderWidth: 1, borderColor: '#333', alignItems: 'center', shadowColor: '#FFD700', shadowOpacity: 0.1, shadowRadius: 20 },
  title: { color: '#FFF', fontSize: 20, fontWeight: '900', marginBottom: 10, textAlign: 'center', letterSpacing: 1 },
  message: { color: '#AAA', fontSize: 15, textAlign: 'center', marginBottom: 25, lineHeight: 22 },
  button: { backgroundColor: '#FFD700', width: '100%', padding: 15, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#0A0A0A', fontWeight: '900', fontSize: 16 }
});
