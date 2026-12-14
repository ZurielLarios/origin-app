import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { RoutineDay } from '../../lib/mockDatabase';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import CustomAlert from '../../components/CustomAlert';

export default function RoutineScreen() {
  const { user, users, routines, createRoutine, toggleExercise } = useAuth();
  const [selectedUser, setSelectedUser] = useState('');
  const [day, setDay] = useState('');
  const [exercise, setExercise] = useState('');
  const [bulkExercises, setBulkExercises] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });

  if (!user) return null;

  const isCoach = user.role === 'coach_caja';
  const userRoutine = routines[user.id] || [];

  const handleSaveRoutine = () => {
    const cleanDay = day.trim();
    const itemsToAdd = [...(exercise.trim() ? [exercise.trim()] : []), ...bulkExercises.split(',').map(s => s.trim()).filter(Boolean)];
    if (!selectedUser || !cleanDay || itemsToAdd.length === 0) return setAlert({ visible: true, title: 'Error', message: 'Faltan datos.', type: 'error' });

    const currentRoutine = (routines[selectedUser] || []).map(r => ({ day: r.day, exercises: [...r.exercises] }));
    const dayIndex = currentRoutine.findIndex(r => r.day.toLowerCase() === cleanDay.toLowerCase());
    
    if (dayIndex >= 0) currentRoutine[dayIndex].exercises.push(...itemsToAdd);
    else currentRoutine.push({ day: cleanDay, exercises: itemsToAdd });

    createRoutine(selectedUser, currentRoutine);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setModalVisible(false); setExercise(''); setBulkExercises('');
    setAlert({ visible: true, title: 'Rutina Guardada', message: 'Ejercicios asignados.', type: 'success' });
  };

  if (isCoach) {
    const students = users.filter((u) => u.role === 'user');
    return (
      <View style={styles.container}>
        <View style={styles.header}><Text style={styles.title}>COACH · RUTINAS</Text></View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {students.map((student) => {
            const countDays = (routines[student.id] || []).length;
            return (
              <TouchableOpacity key={student.id} style={styles.studentCard} onPress={() => { setSelectedUser(student.id); setDay('Lunes'); setModalVisible(true); }}>
                <View style={styles.studentRow}>
                  <View style={styles.iconBox}><Ionicons name="fitness" size={24} color="#FFD700" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{student.full_name}</Text>
                    <Text style={styles.studentHint}>{countDays} día(s) asignados</Text>
                  </View>
                  <Ionicons name="add-circle" size={26} color="#FFD700" />
                </View>
              </TouchableOpacity>
            );
          })}
          <View style={{ height: 40 }} />
        </ScrollView>

        <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>CREAR RUTINA</Text>
              <TextInput style={styles.input} placeholder="Día (Ej. Lunes)" placeholderTextColor="#666" value={day} onChangeText={setDay} />
              <TextInput style={styles.input} placeholder="Ejercicio 1 (Ej. Sentadillas 4x12)" placeholderTextColor="#666" value={exercise} onChangeText={setExercise} />
              <TextInput style={styles.input} placeholder="Varios separados por coma" placeholderTextColor="#666" value={bulkExercises} onChangeText={setBulkExercises} />
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveRoutine}><Text style={styles.saveBtnText}>GUARDAR</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={{ marginTop: 15 }}><Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold' }}>Cancelar</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
        <CustomAlert visible={alert.visible} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert(p => ({ ...p, visible: false }))} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}><Text style={styles.title}>MI RUTINA</Text></View>
      {userRoutine.length === 0 && <Text style={styles.emptyRoutine}>Tu coach aún no te ha asignado una rutina.</Text>}
      {userRoutine.map((dayObj, idx) => (
        <LinearGradient key={idx} colors={['#1A1A1A', '#0A0A0A']} style={styles.routineCard}>
          <Text style={styles.routineDay}>{dayObj.day.toUpperCase()}</Text>
          {dayObj.exercises.map((ex, i) => {
            const isDone = user.routineProgress?.includes(ex);
            return (
              <TouchableOpacity key={i} style={styles.exerciseRow} onPress={() => { toggleExercise(ex); Haptics.selectionAsync().catch(() => {}); }}>
                <Ionicons name={isDone ? 'checkbox' : 'square-outline'} size={24} color={isDone ? '#4ADE80' : '#666'} />
                <Text style={[styles.exerciseText, isDone && styles.exerciseDone]}>{ex}</Text>
              </TouchableOpacity>
            );
          })}
        </LinearGradient>
      ))}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 20 },
  header: { marginTop: 40, marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '900', color: '#FFF', letterSpacing: 2 },
  studentCard: { backgroundColor: '#111', padding: 18, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  iconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,215,0,0.1)', justifyContent: 'center', alignItems: 'center' },
  studentName: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  studentHint: { color: '#666', fontSize: 12, marginTop: 2 },
  emptyRoutine: { color: '#666', textAlign: 'center', marginTop: 40, fontStyle: 'italic' },
  routineCard: { padding: 20, borderRadius: 20, marginBottom: 15, borderWidth: 1, borderColor: '#222' },
  routineDay: { color: '#FFD700', fontSize: 16, fontWeight: '900', marginBottom: 15, letterSpacing: 1 },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, gap: 12 },
  exerciseText: { color: '#FFF', fontSize: 15 },
  exerciseDone: { textDecorationLine: 'line-through', color: '#666' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#111', padding: 24, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 20 },
  input: { backgroundColor: '#050505', color: '#FFF', padding: 15, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#222' },
  saveBtn: { backgroundColor: '#FFD700', padding: 16, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 15 },
});
