import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

export default function CashiersScreen() {
  const { users, shifts } = useAuth();
  const cashiers = users.filter((u: any) => u.role === 'cashier');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFD700" />
        </TouchableOpacity>
        <Text style={styles.title}>PERSONAL DE CAJA</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {cashiers.map((cashier: any) => {
          const cashierShifts = shifts.filter((s: any) => s.cashierId === cashier.id);
          const currentShift = cashierShifts.find((s: any) => s.clockOut === 'En turno');
          const isOnline = !!currentShift;
          
          // Total recaudado hoy
          const todayStr = new Date().toISOString().split('T')[0];
          const totalToday = cashierShifts
            .filter((s: any) => s.date === todayStr)
            .reduce((sum: number, s: any) => sum + s.cashCollected, 0);

          return (
            <LinearGradient key={cashier.id} colors={['#1e1e1e', '#111']} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.statusDot, { backgroundColor: isOnline ? '#4ADE80' : '#666' }]} />
                  <Text style={styles.cashierName}>{cashier.full_name}</Text>
                </View>
                <Text style={styles.cashierStatus}>{isOnline ? 'EN TURNO' : 'DESCONECTADO'}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.dataBox}>
                  <Text style={styles.dataLabel}>CONEXIÓN HOY</Text>
                  <Text style={styles.dataValue}>{currentShift ? currentShift.clockIn : '--:--'}</Text>
                </View>
                <View style={styles.dataBox}>
                  <Text style={styles.dataLabel}>CAJA HOY</Text>
                  <Text style={[styles.dataValue, { color: '#4ADE80' }]}>${totalToday}</Text>
                </View>
              </View>

              <Text style={styles.historyTitle}>ÚLTIMOS TURNOS</Text>
              {cashierShifts.map((shift: any) => (
                <View key={shift.id} style={styles.historyRow}>
                  <Text style={styles.historyDate}>{shift.date}</Text>
                  <View style={styles.historyTimeBox}>
                    <Ionicons name="time-outline" size={14} color="#888" />
                    <Text style={styles.historyTime}>{shift.clockIn} - {shift.clockOut}</Text>
                  </View>
                  <Text style={styles.historyCash}>${shift.cashCollected}</Text>
                </View>
              ))}
            </LinearGradient>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 40, marginBottom: 20 },
  backButton: { padding: 5 },
  title: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  card: { padding: 20, borderRadius: 20, marginBottom: 15, borderWidth: 1, borderColor: '#333' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  cashierName: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  cashierStatus: { color: '#888', fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
  divider: { height: 1, backgroundColor: '#222', marginVertical: 15 },
  row: { flexDirection: 'row', gap: 15, marginBottom: 15 },
  dataBox: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', padding: 15, borderRadius: 10, borderWidth: 1, borderColor: '#222' },
  dataLabel: { color: '#666', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 5 },
  dataValue: { color: '#FFF', fontSize: 20, fontWeight: '900' },
  historyTitle: { color: '#FFD700', fontSize: 12, fontWeight: 'bold', marginBottom: 10, marginTop: 5 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  historyDate: { color: '#888', fontSize: 12, flex: 1 },
  historyTimeBox: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, justifyContent: 'center' },
  historyTime: { color: '#AAA', fontSize: 12 },
  historyCash: { color: '#FFF', fontWeight: 'bold', fontSize: 14, flex: 1, textAlign: 'right' }
});
