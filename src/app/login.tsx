import { useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, Image, Animated, Easing, Modal, ScrollView } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

export default function LoginScreen() {
  const { login } = useAuth();
  const [id, setId] = useState(''); 
  const [pin, setPin] = useState(''); 
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Animación de los anillos dorados
  const spinValue1 = useRef(new Animated.Value(0)).current;
  const spinValue2 = useRef(new Animated.Value(0)).current;

  useState(() => {
    Animated.loop(Animated.timing(spinValue1, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true })).start();
    Animated.loop(Animated.timing(spinValue2, { toValue: 1, duration: 2000, easing: Easing.linear, useNativeDriver: true })).start();
  });

  const spin1 = spinValue1.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const spin2 = spinValue2.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });

  const handleLogin = async () => {
    if (!id || !pin) return setError('Ingresa tus credenciales.');
    setError('');
    setIsLoggingIn(true);

    // Delay artificial para que se aprecie la animación
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    try {
      const success = await login(id, pin);
      if (!success) {
        setIsLoggingIn(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError('Credenciales incorrectas. Verifica tu PIN.');
      }
    } catch (e: any) {
      setIsLoggingIn(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e.message); 
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Image source={require('../../assets/images/IconOrigin.jpg')} style={{ width: 100, height: 100, borderRadius: 50, marginBottom: 15 }} />
          <Text style={styles.subtitle}>ORIGIN TRAINING CLUB</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={20} color="#666" style={styles.icon} />
            <TextInput style={styles.input} placeholder="Teléfono" placeholderTextColor="#666" autoCapitalize="none" value={id} onChangeText={setId} />
          </View>
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.icon} />
            <TextInput style={styles.input} placeholder="PIN de 4 dígitos" placeholderTextColor="#666" keyboardType="numeric" maxLength={4} secureTextEntry value={pin} onChangeText={setPin} />
          </View>

          {error ? (
            <View style={{ backgroundColor: 'rgba(239,68,68,0.1)', padding: 10, borderRadius: 8, marginBottom: 15 }}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <TouchableOpacity onPress={handleLogin} activeOpacity={0.8}>
            <LinearGradient colors={['#FFD700', '#B8860B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.loginBtn}>
              <Text style={styles.loginBtnText}>INICIAR SESIÓN</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 40, alignItems: 'center' }}>
          <Text style={{ color: '#444', fontSize: 10, fontWeight: 'bold', letterSpacing: 2 }}>POWERED BY PRAXIFY</Text>
        </View>
      </ScrollView>

      {/* MODAL DE CARGA CON ANILLOS GIRATORIOS */}
      <Modal visible={isLoggingIn} transparent animationType="fade">
        <View style={styles.loadingOverlay}>
          <View style={{ position: 'relative', width: 160, height: 160, justifyContent: 'center', alignItems: 'center' }}>
            <Animated.View style={[styles.ring, { width: 140, height: 140, borderRadius: 70, transform: [{ rotate: spin1 }] }]} />
            <Animated.View style={[styles.ring, { width: 100, height: 100, borderRadius: 50, borderTopColor: 'transparent', borderBottomColor: '#FFD700', transform: [{ rotate: spin2 }] }]} />
            <Image source={require('../../assets/images/IconOrigin.jpg')} style={{ width: 60, height: 60, borderRadius: 30, position: 'absolute' }} />
          </View>
          <Text style={styles.loadingText}>VERIFICANDO IDENTIDAD...</Text>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 30 },
  header: { alignItems: 'center', marginBottom: 40 },
  subtitle: { fontSize: 12, color: '#FFD700', letterSpacing: 8, fontWeight: 'bold', marginTop: 5 },
  form: { width: '100%' },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111', borderRadius: 12, borderWidth: 1, borderColor: '#222', marginBottom: 15, paddingHorizontal: 15 },
  icon: { marginRight: 10 },
  input: { flex: 1, color: '#FFF', paddingVertical: 18, fontSize: 16 },
  errorText: { color: '#EF4444', textAlign: 'center', fontWeight: 'bold', fontSize: 12 },
  loginBtn: { padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  loginBtnText: { color: '#0A0A0A', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  loadingOverlay: { flex: 1, backgroundColor: 'rgba(5,5,5,0.95)', justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', borderWidth: 3, borderColor: 'rgba(255,215,0,0.2)', borderTopColor: '#FFD700', borderRightColor: '#FFD700' },
  loadingText: { color: '#FFD700', marginTop: 30, fontSize: 12, fontWeight: 'bold', letterSpacing: 3 },
});
