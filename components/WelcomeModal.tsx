import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function WelcomeModal() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const checkFirstTime = async () => {
      const seen = await AsyncStorage.getItem('@origin_welcome_seen');
      if (!seen) setVisible(true);
    };
    checkFirstTime();
  }, []);

  const handleClose = async () => {
    await AsyncStorage.setItem('@origin_welcome_seen', 'true');
    setVisible(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Ionicons name="sparkles" size={50} color="#FFD700" style={{ marginBottom: 20 }} />
          <Text style={styles.title}>¡BIENVENIDO A ORIGIN!</Text>
          <Text style={styles.desc}>Estas son las 3 cosas que puedes hacer en la app:</Text>
          
          <View style={styles.feature}>
            <Ionicons name="qr-code" size={24} color="#FFD700" />
            <Text style={styles.featureText}>Escanea el QR en recepción para registrar tu entrada.</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="flame" size={24} color="#EF4444" />
            <Text style={styles.featureText}>Acumula días de racha y compártelos en tus historias.</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="cart" size={24} color="#4ADE80" />
            <Text style={styles.featureText}>Compra suplementos y bebidas directo desde tu celular.</Text>
          </View>

          <TouchableOpacity style={styles.btn} onPress={handleClose}>
            <Text style={styles.btnText}>¡ENTENDIDO, A ENTRENAR!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#111', padding: 30, borderRadius: 24, borderWidth: 1, borderColor: '#333', alignItems: 'center' },
  title: { color: '#FFF', fontSize: 22, fontWeight: '900', marginBottom: 10, textAlign: 'center' },
  desc: { color: '#888', fontSize: 14, textAlign: 'center', marginBottom: 30 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20, width: '100%' },
  featureText: { color: '#FFF', fontSize: 14, flex: 1, lineHeight: 20 },
  btn: { backgroundColor: '#FFD700', width: '100%', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 15 },
});
