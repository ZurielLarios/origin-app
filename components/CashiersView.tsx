import { useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput } from 'react-native';
import { useAuth, isShiftActive, getActiveShiftForCashier } from '../context/AuthContext';
import { getRoleLabel } from '../lib/mockDatabase';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import CustomAlert from './CustomAlert';

export default function CashiersView() {
  const { users, shifts, updateCashierSchedule, openCashierShift, closeCashierShift } = useAuth();
  const [selectedCashierId, setSelectedCashierId] = useState<string | null>(null);
  const [weeklyHoursInput, setWeeklyHoursInput] = useState('40');
  const [dailyHoursInput, setDailyHoursInput] = useState('8');
  const [openingCashInput, setOpeningCashInput] = useState('500');
  const [closingCashInput, setClosingCashInput] = useState('0');
  const [alert, setAlert] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'warning';
  }>({ visible: false, title: '', message: '', type: 'success' });

  const staffUsers = useMemo(
    () => users.filter((u) => u.role === 'coach_caja'),
    [users]
  );

  const selectedCashier = useMemo(
    () => staffUsers.find((c) => c.id === selectedCashierId) ?? null,
    [staffUsers, selectedCashierId]
  );

  const activeShift = useMemo(
    () => (selectedCashierId ? getActiveShiftForCashier(shifts, selectedCashierId) : undefined),
    [shifts, selectedCashierId]
  );

  const handleSelectCashier = (cashierId: string) => {
    const target = staffUsers.find((c) => c.id === cashierId);
    setSelectedCashierId(cashierId);
    setWeeklyHoursInput(String(target?.weeklyHours ?? 40));
    setDailyHoursInput(String(target?.dailyHours ?? 8));
    const currentShift = getActiveShiftForCashier(shifts, cashierId);
    if (currentShift) {
      const expected = (Number(currentShift.openingCash) || 0) + (Number(currentShift.cashCollected) || 0);
      setClosingCashInput(String(expected));
    } else {
      setOpeningCashInput('500');
    }
  };

  const handleSaveSchedule = () => {
    if (!selectedCashierId) return;
    const weekly = parseFloat(weeklyHoursInput);
    const daily = parseFloat(dailyHoursInput);
    if (Number.isNaN(weekly) || weekly <= 0 || Number.isNaN(daily) || daily <= 0) {
      return setAlert({ visible: true, title: 'Error', message: 'Ingresa horas válidas mayores a 0', type: 'error' });
    }
    updateCashierSchedule(selectedCashierId, weekly, daily);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAlert({ visible: true, title: 'Horario Guardado', message: 'Se actualizaron las horas de Coach/Caja', type: 'success' });
  };

  const handleOpenShift = () => {
    if (!selectedCashierId) return;
    const opening = parseFloat(openingCashInput);
    if (Number.isNaN(opening) || opening < 0) {
      return setAlert({ visible: true, title: 'Error', message: 'Ingresa un fondo inicial válido', type: 'error' });
    }
    openCashierShift(selectedCashierId, opening);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAlert({ visible: true, title: 'Turno Abierto', message: `Caja abierta con $${opening}`, type: 'success' });
  };

  const handleCloseShift = () => {
    if (!selectedCashierId || !activeShift) return;
    const closing = parseFloat(closingCashInput);
    if (Number.isNaN(closing) || closing < 0) {
      return setAlert({ visible: true, title: 'Error', message: 'Ingresa un monto de cierre válido', type: 'error' });
    }
    const expected = (Number(activeShift.openingCash) || 0) + (Number(activeShift.cashCollected) || 0);
    const difference = closing - expected;
    
    closeCashierShift(selectedCashierId, closing);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    
    if (Math.abs(difference) < 1) {
      setAlert({ visible: true, title: '¡Caja Cuadrada!', message: `El monto coincide exactamente con lo esperado ($${expected}).`, type: 'success' });
    } else if (difference > 0) {
      setAlert({ visible: true, title: 'Sobrante en Caja', message: `Hay un sobrante de $${difference}. Revisa las ventas.`, type: 'warning' });
    } else {
      setAlert({ visible: true, title: 'Faltante en Caja', message: `Faltan $${Math.abs(difference)}. Revisa las ventas.`, type: 'error' });
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>PERSONAL COACH/CAJA</Text>
      <Text style={styles.subHeader}>Turnos, horas de trabajo y control de caja</Text>

      <FlatList
        data={staffUsers}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const itemShift = getActiveShiftForCashier(shifts, item.id);
          const isSelected = selectedCashierId === item.id;
          return (
            <TouchableOpacity
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => handleSelectCashier(item.id)}
            >
              <View style={styles.avatar}>
                <Ionicons name="person" size={24} color="#FFD700" />
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{item.full_name}</Text>
                <Text style={styles.role}>
                  {getRoleLabel(item.role)} · {item.weeklyHours ?? 40}h/sem · {item.dailyHours ?? 8}h/día
                </Text>
                <Text style={styles.status}>
                  {itemShift
                    ? `En turno (${itemShift.clockIn}) · Fondo: $${itemShift.openingCash} · Efectivo: $${itemShift.cashCollected}`
                    : 'Sin turno activo'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No hay usuarios Coach/Caja registrados.</Text>}
      />

      {selectedCashier && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{selectedCashier.full_name}</Text>

          <Text style={styles.fieldLabel}>Horas Semanales y Diarias</Text>
          <View style={styles.rowInputs}>
            <TextInput
              style={styles.input}
              placeholder="Horas/sem"
              placeholderTextColor="#666"
              keyboardType="numeric"
              value={weeklyHoursInput}
              onChangeText={setWeeklyHoursInput}
            />
            <TextInput
              style={styles.input}
              placeholder="Horas/día"
              placeholderTextColor="#666"
              keyboardType="numeric"
              value={dailyHoursInput}
              onChangeText={setDailyHoursInput}
            />
            <TouchableOpacity style={styles.smallBtn} onPress={handleSaveSchedule}>
              <Text style={styles.smallBtnText}>GUARDAR</Text>
            </TouchableOpacity>
          </View>

          {!activeShift ? (
            <>
              <Text style={styles.fieldLabel}>Abrir Turno de Caja</Text>
              <View style={styles.rowInputs}>
                <TextInput
                  style={styles.input}
                  placeholder="Fondo inicial ($)"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  value={openingCashInput}
                  onChangeText={setOpeningCashInput}
                />
                <TouchableOpacity style={styles.openBtn} onPress={handleOpenShift}>
                  <Text style={styles.smallBtnText}>ABRIR TURNO</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.fieldLabel}>
                Turno activo desde {activeShift.clockIn} · Fondo: ${activeShift.openingCash} · Ventas efectivo: $
                {activeShift.cashCollected}
              </Text>
              <View style={styles.rowInputs}>
                <TextInput
                  style={styles.input}
                  placeholder="Efectivo cierre ($)"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  value={closingCashInput}
                  onChangeText={setClosingCashInput}
                />
                <TouchableOpacity style={styles.closeShiftBtn} onPress={handleCloseShift}>
                  <Text style={styles.closeShiftText}>CERRAR TURNO</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      )}

      <CustomAlert
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', padding: 20 },
  headerTitle: { color: '#FFF', fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  subHeader: { color: '#888', fontSize: 13, marginTop: 4, marginBottom: 16 },
  empty: { color: '#666', fontStyle: 'italic', marginTop: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141414',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#222',
  },
  cardSelected: { borderColor: '#FFD700' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1F1F1F',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  info: { flex: 1 },
  name: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  role: { color: '#FFD700', fontSize: 12, marginTop: 2 },
  status: { color: '#4ADE80', fontSize: 11, marginTop: 3 },
  panel: {
    backgroundColor: '#141414',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
    marginTop: 10,
  },
  panelTitle: { color: '#FFD700', fontSize: 16, fontWeight: '900', marginBottom: 10 },
  fieldLabel: { color: '#CCC', fontSize: 12, marginBottom: 6, marginTop: 6 },
  rowInputs: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  input: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    color: '#FFF',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#262626',
  },
  smallBtn: { backgroundColor: '#FFD700', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 10 },
  smallBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 11 },
  openBtn: { backgroundColor: '#4ADE80', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 10 },
  closeShiftBtn: { backgroundColor: '#EF4444', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 10 },
  closeShiftText: { color: '#FFF', fontWeight: '900', fontSize: 11 },
});
