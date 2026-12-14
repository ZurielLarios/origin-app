import { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import CustomAlert from '../../components/CustomAlert';

export default function ClassesScreen() {
  const { classes, bookClass, user } = useAuth();
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });
  const [selectedClass, setSelectedClass] = useState<any>(null);

  if (!user) return null;

  const handleBook = (cls: any) => {
    const hasBooked = cls.bookedBy?.includes(user.id);
    if (cls.booked >= cls.capacity && !hasBooked) return setAlert({ visible: true, title: 'Clase Llena', message: 'No hay lugares.', type: 'error' });
    
    setSelectedClass(cls);
    setAlert({ 
      visible: true, 
      title: hasBooked ? 'Cancelar Reserva' : 'Confirmar Reserva', 
      message: hasBooked ? `¿Liberar tu lugar en ${cls.title}?` : `¿Reservar lugar para ${cls.title}?`, 
      type: 'warning' 
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}><Text style={styles.title}>CLASES</Text></View>
      <FlatList
        data={classes}
        keyExtractor={item => item.id}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const hasBooked = item.bookedBy?.includes(user.id);
          const isFull = item.booked >= item.capacity && !hasBooked;
          const available = item.capacity - item.booked;
          
          return (
            <LinearGradient colors={['#1A1A1A', '#0A0A0A']} style={styles.card}>
              <View style={styles.iconBox}><Ionicons name="barbell" size={24} color="#FFD700" /></View>
              <View style={styles.info}>
                <Text style={styles.classTitle}>{item.title}</Text>
                <Text style={styles.classTime}>{item.time} • {item.instructor}</Text>
                <View style={styles.spotsRow}>
                  <Ionicons name="people" size={14} color={isFull ? "#EF4444" : "#4ADE80"} />
                  <Text style={[styles.spots, { color: isFull ? "#EF4444" : "#4ADE80" }]}>
                    {hasBooked ? 'RESERVADO POR TI' : isFull ? 'LLENO' : `${available} lugares`}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={[styles.bookBtn, isFull && styles.fullBtn, hasBooked && styles.cancelBtn]} onPress={() => handleBook(item)} disabled={isFull}>
                <Text style={[styles.bookText, isFull && { color: '#666' }, hasBooked && { color: '#FFF' }]}>
                  {hasBooked ? 'CANCELAR' : isFull ? 'LLENO' : 'RESERVAR'}
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          );
        }}
      />
      <CustomAlert
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => {
          if (alert.type === 'warning' && selectedClass) {
            bookClass(selectedClass.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setAlert({ visible: true, title: 'Listo', message: 'Reserva actualizada.', type: 'success' });
          } else {
            setAlert({ ...alert, visible: false });
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 20 },
  header: { marginTop: 40, marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '900', color: '#FFF', letterSpacing: 2 },
  card: { padding: 20, borderRadius: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#222' },
  iconBox: { backgroundColor: 'rgba(255,215,0,0.1)', width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  info: { flex: 1 },
  classTitle: { color: '#FFF', fontSize: 16, fontWeight: '900', marginBottom: 5 },
  classTime: { color: '#666', fontSize: 12, marginBottom: 8 },
  spotsRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  spots: { fontSize: 11, fontWeight: 'bold' },
  bookBtn: { backgroundColor: '#FFD700', paddingVertical: 10, paddingHorizontal: 15, borderRadius: 10 },
  fullBtn: { backgroundColor: '#222' },
  cancelBtn: { backgroundColor: '#EF4444' },
  bookText: { color: '#0A0A0A', fontWeight: '900', fontSize: 12 },
});
