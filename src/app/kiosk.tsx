import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

export default function KioskScreen() {
  const router = useRouter();
  const [recentEntries, setRecentEntries] = useState<any[]>([]);

  useEffect(() => {
    // Escuchar check-ins en tiempo real
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'checkins' },
        async (payload) => {
          const newCheckin = payload.new;
          // Buscar los datos del usuario
          const { data: user } = await supabase.from('users').select('full_name, avatar_uri').eq('id', newCheckin.user_id).single();
          
          if (user) {
            setRecentEntries(prev => [
              { id: newCheckin.id, name: user.full_name, avatar: user.avatar_uri, time: new Date().toLocaleTimeString() },
              ...prev
            ].slice(0, 5)); // Solo mostramos los últimos 5
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
        <Ionicons name="close-circle" size={40} color="#333" />
      </TouchableOpacity>

      <Text style={styles.title}>ORIGIN TRAINING CLUB</Text>
      <Text style={styles.subtitle}>ACCESO EN TIEMPO REAL</Text>

      <View style={styles.feedContainer}>
        {recentEntries.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 100 }}>
            <Ionicons name="qr-code-outline" size={80} color="#222" />
            <Text style={{ color: '#444', marginTop: 20, fontSize: 16 }}>Esperando escaneos...</Text>
          </View>
        ) : (
          recentEntries.map((entry, index) => (
            <View key={entry.id} style={[styles.userCard, index === 0 && styles.latestCard]}>
              {entry.avatar ? (
                <Image source={{ uri: entry.avatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }]}>
                  <Ionicons name="person" size={24} color="#666" />
                </View>
              )}
              <View style={{ flex: 1, marginLeft: 15 }}>
                <Text style={styles.userName}>{entry.name}</Text>
                <Text style={styles.userTime}>Entró a las {entry.time}</Text>
              </View>
              {index === 0 && <Ionicons name="checkmark-circle" size={30} color="#4ADE80" />}
            </View>
          ))
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Escanea el QR impreso en recepción para entrar</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 40, justifyContent: 'center' },
  closeBtn: { position: 'absolute', top: 40, right: 40 },
  title: { fontSize: 36, fontWeight: '900', color: '#FFD700', letterSpacing: 4, textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#666', letterSpacing: 6, fontWeight: 'bold', textAlign: 'center', marginBottom: 60 },
  feedContainer: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111', padding: 20, borderRadius: 20, marginBottom: 15, borderWidth: 1, borderColor: '#222' },
  latestCard: { borderColor: '#4ADE80', borderWidth: 2, backgroundColor: 'rgba(74,222,128,0.05)' },
  avatar: { width: 60, height: 60, borderRadius: 30 },
  userName: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  userTime: { color: '#888', fontSize: 14, marginTop: 4 },
  footer: { alignItems: 'center', marginTop: 30 },
  footerText: { color: '#444', fontSize: 16, fontWeight: 'bold' },
});
