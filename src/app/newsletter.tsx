import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, Modal, TextInput, ScrollView } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import CustomAlert from '../../components/CustomAlert';

export default function NewsletterScreen() {
  const { user, newsletters, addNewsletter } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });

  const isAdmin = user?.role === 'admin';

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.8 });
    if (!res.canceled) setImageUri(res.assets[0].uri);
  };

  const handleSave = () => {
    if (!title.trim() || !content.trim()) return setAlert({ visible: true, title: 'Error', message: 'Llena título y contenido.', type: 'error' });
    addNewsletter(title, content, imageUri);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTitle(''); setContent(''); setImageUri(null); setModalVisible(false);
    setAlert({ visible: true, title: 'Publicado', message: 'Noticia publicada en la app.', type: 'success' });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>BLOG / NOTICIAS</Text>
        {isAdmin && (
          <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
            <Ionicons name="add" size={24} color="#0A0A0A" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={newsletters}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={styles.empty}>Aún no hay noticias publicadas.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            {item.image && <Image source={{ uri: item.image }} style={styles.image} />}
            <View style={{ padding: 15 }}>
              <Text style={styles.date}>{item.date}</Text>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardContent} numberOfLines={3}>{item.content}</Text>
            </View>
          </View>
        )}
      />

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalBg}>
          <ScrollView style={styles.modalCard} contentContainerStyle={{ paddingBottom: 20 }}>
            <Text style={styles.modalTitle}>NUEVA NOTICIA</Text>
            
            <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
              {imageUri ? <Image source={{ uri: imageUri }} style={styles.previewImg} /> : <><Ionicons name="camera" size={30} color="#666" /><Text style={{ color: '#666', marginTop: 5 }}>Subir Imagen</Text></>}
            </TouchableOpacity>

            <TextInput style={styles.input} placeholder="Título de la noticia" placeholderTextColor="#666" value={title} onChangeText={setTitle} />
            <TextInput style={[styles.input, { height: 120, textAlignVertical: 'top' }]} placeholder="Escribe el contenido aquí..." placeholderTextColor="#666" multiline value={content} onChangeText={setContent} />
            
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>PUBLICAR</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={{ marginTop: 15 }}>
              <Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold' }}>Cancelar</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <CustomAlert visible={alert.visible} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert(p => ({ ...p, visible: false }))} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 40, marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '900', color: '#FFF', letterSpacing: 2 },
  addBtn: { backgroundColor: '#FFD700', padding: 10, borderRadius: 12 },
  empty: { color: '#666', textAlign: 'center', marginTop: 50, fontStyle: 'italic' },
  card: { backgroundColor: '#111', borderRadius: 20, marginBottom: 20, overflow: 'hidden', borderWidth: 1, borderColor: '#222' },
  image: { width: '100%', height: 180 },
  date: { color: '#FFD700', fontSize: 11, fontWeight: 'bold', marginBottom: 5 },
  cardTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 8 },
  cardContent: { color: '#AAA', fontSize: 14, lineHeight: 20 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#111', padding: 24, borderRadius: 20, borderWidth: 1, borderColor: '#333', maxHeight: '80%' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 20 },
  imagePicker: { height: 150, backgroundColor: '#050505', borderRadius: 12, borderWidth: 1, borderColor: '#333', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', marginBottom: 15, overflow: 'hidden' },
  previewImg: { width: '100%', height: '100%' },
  input: { backgroundColor: '#050505', color: '#FFF', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#222', marginBottom: 15 },
  saveBtn: { backgroundColor: '#FFD700', padding: 18, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 15 }
});
