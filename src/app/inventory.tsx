import { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, Image } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Product } from '../../lib/mockDatabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import CustomAlert from '../../components/CustomAlert';

export default function InventoryScreen() {
  const { products, addProduct, updateProduct, deleteProduct } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });

  const openEdit = (prod: Product) => {
    setEditingProd(prod);
    setName(prod.name); setPrice(prod.price.toString()); setStock(prod.stock.toString());
    setModalVisible(true);
  };

  const handleSave = () => {
    const numPrice = parseFloat(price);
    const numStock = parseInt(stock, 10);
    if (!name.trim() || isNaN(numPrice) || isNaN(numStock)) {
      return setAlert({ visible: true, title: 'Error', message: 'Llena todos los campos.', type: 'error' });
    }

    if (editingProd) {
      updateProduct(editingProd.id, { name, price: numPrice, stock: numStock });
      setAlert({ visible: true, title: 'Actualizado', message: 'Producto modificado.', type: 'success' });
    } else {
      addProduct({ name, price: numPrice, stock: numStock, image: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=200' });
      setAlert({ visible: true, title: 'Creado', message: 'Producto agregado.', type: 'success' });
    }
    
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setModalVisible(false); setEditingProd(null); setName(''); setPrice(''); setStock('');
  };

  const handleDelete = (id: number) => {
    deleteProduct(id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAlert({ visible: true, title: 'Eliminado', message: 'Producto borrado del inventario.', type: 'success' });
  };

  const totalValue = products.reduce((acc, p) => acc + (p.price * p.stock), 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>INVENTARIO</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => { setEditingProd(null); setName(''); setPrice(''); setStock(''); setModalVisible(true); }}>
          <Ionicons name="add" size={24} color="#0A0A0A" />
        </TouchableOpacity>
      </View>

      <LinearGradient colors={['#1A1A1A', '#0A0A0A']} style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>VALOR TOTAL</Text>
        <Text style={styles.summaryValue}>${totalValue.toLocaleString()}</Text>
      </LinearGradient>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={styles.productCard}>
            <Image source={{ uri: item.image }} style={styles.productImage} />
            <View style={styles.productInfo}>
              <Text style={styles.productName}>{item.name}</Text>
              <Text style={styles.productPrice}>${item.price} · Stock: {item.stock}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => openEdit(item)} style={styles.iconBtn}>
                <Ionicons name="pencil" size={18} color="#38BDF8" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.iconBtn}>
                <Ionicons name="trash" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingProd ? 'EDITAR PRODUCTO' : 'NUEVO PRODUCTO'}</Text>
            <TextInput style={styles.input} placeholder="Nombre" placeholderTextColor="#666" value={name} onChangeText={setName} />
            <TextInput style={styles.input} placeholder="Precio ($)" placeholderTextColor="#666" keyboardType="numeric" value={price} onChangeText={setPrice} />
            <TextInput style={styles.input} placeholder="Stock" placeholderTextColor="#666" keyboardType="numeric" value={stock} onChangeText={setStock} />
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}><Text style={styles.saveBtnText}>GUARDAR</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={{ marginTop: 15 }}><Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold' }}>Cancelar</Text></TouchableOpacity>
          </View>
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
  summaryCard: { padding: 24, borderRadius: 20, borderWidth: 1, borderColor: '#222', marginBottom: 20 },
  summaryLabel: { color: '#666', fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
  summaryValue: { color: '#4ADE80', fontSize: 32, fontWeight: '900', marginVertical: 5 },
  productCard: { flexDirection: 'row', backgroundColor: '#111', padding: 15, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: '#222', alignItems: 'center' },
  productImage: { width: 50, height: 50, borderRadius: 10, backgroundColor: '#222' },
  productInfo: { flex: 1, marginLeft: 15 },
  productName: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  productPrice: { color: '#FFD700', fontSize: 13, marginTop: 3 },
  iconBtn: { padding: 8, backgroundColor: '#1A1A1A', borderRadius: 8, borderWidth: 1, borderColor: '#333' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#111', padding: 24, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 20, textAlign: 'center' },
  input: { backgroundColor: '#050505', color: '#FFF', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#222', marginBottom: 12 },
  saveBtn: { backgroundColor: '#FFD700', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 15 },
});
