import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Linking, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import { supabase } from '../lib/supabase';

export default function UpdateWall({ children }: { children: React.ReactNode }) {
  const [requiresUpdate, setRequiresUpdate] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkVersion = async () => {
      try {
        const currentVersion = Application.nativeApplicationVersion || '1.0.0';
        
        const { data, error } = await supabase.from('app_config').select('*').limit(1).single();
        
        if (data && !error) {
          // Comparación simple de versiones (ej. "1.0.0" vs "1.0.1")
          if (currentVersion < data.min_version) {
            setRequiresUpdate(true);
            setDownloadUrl(data.download_url);
          }
        }
      } catch (e) {
        console.log('Error checking version:', e);
      } finally {
        setChecking(false);
      }
    };

    checkVersion();
  }, []);

  if (checking) {
    return (
      <View style={{ flex: 1, backgroundColor: '#050505', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#FFD700" />
      </View>
    );
  }

  if (requiresUpdate) {
    return (
      <Modal visible={true} animationType="fade" transparent={false}>
        <View style={styles.container}>
          <Ionicons name="cloud-download" size={80} color="#FFD700" style={{ marginBottom: 20 }} />
          <Text style={styles.title}>ACTUALIZACIÓN REQUERIDA</Text>
          <Text style={styles.subtitle}>
            Hay una nueva versión de ORIGIN disponible. Para seguir usando la app y registrar tus entrenamientos, por favor actualiza.
          </Text>
          
          <TouchableOpacity style={styles.btn} onPress={() => Linking.openURL(downloadUrl)}>
            <Text style={styles.btnText}>ACTUALIZAR AHORA</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', justifyContent: 'center', alignItems: 'center', padding: 40 },
  title: { color: '#FFF', fontSize: 24, fontWeight: '900', textAlign: 'center', letterSpacing: 2, marginBottom: 15 },
  subtitle: { color: '#AAA', fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 40 },
  btn: { backgroundColor: '#FFD700', paddingVertical: 18, paddingHorizontal: 40, borderRadius: 30 },
  btnText: { color: '#0A0A0A', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
});
