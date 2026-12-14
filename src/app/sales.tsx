import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { CartItem } from '../../lib/mockDatabase';
import CustomAlert from '../../components/CustomAlert';

export default function SalesScreen() {
  const { user, products, registerSale, deductStock } = useAuth();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cashReceived, setCashReceived] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'success' as any });

  const addToCart = (id: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart(prev => {
      const existing = prev.find(item => item.id === id);
      if (existing) return prev.map(i => i.id === id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { id, quantity: 1 }];
    });
  };

  const removeFromCart = (id: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart(prev => {
      const existing = prev.find(i => i.id === id);
      if (existing && existing.quantity > 1) return prev.map(i => i.id === id ? { ...i, quantity: i.quantity - 1 } : i);
      return prev.filter(i => i.id !== id);
    });
  };

  const total = cart.reduce((sum, item) => {
    const product = products.find(p => p.id === item.id);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  const change = Number(cashReceived) > total ? Number(cashReceived) - total : 0;

  const generateTicket = async (saleId: string, saleTotal: number) => {
    const itemsHtml = cart.map(item => {
      const p = products.find(prod => prod.id === item.id);
      return `<tr><td>${item.quantity}x ${p?.name}</td><td>$${(p?.price || 0) * item.quantity}</td></tr>`;
    }).join('');

    const html = `
      <html>
        <body style="font-family: Helvetica, sans-serif; padding: 20px;">
          <div style="text-align: center;">
            <h1 style="margin-bottom: 0;">ORIGIN</h1>
            <p style="color: #666; margin-top: 5px;">TRAINING CLUB</p>
          </div>
          <hr />
          <p><strong>Ticket:</strong> ${saleId}</p>
          <p><strong>Fecha:</strong> ${new Date().toLocaleString()}</p>
          <p><strong>Cajero:</strong> ${user?.full_name}</p>
          <hr />
          <table style="width: 100%; text-align: left;">
            ${itemsHtml}
          </table>
          <hr />
          <h2 style="text-align: right;">Total: $${saleTotal}</h2>
          ${Number(cashReceived) > 0 ? `<p style="text-align: right;">Recibido: $${cashReceived}<br/>Cambio: $${change}</p>` : ''}
          <p style="text-align: center; color: #888; margin-top: 40px;">¡Gracias por entrenar con nosotros!</p>
        </body>
      </html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri);
    } catch (e) {
      console.log('Error generando PDF', e);
    }
  };

  const handleCheckout = async (method: 'cash' | 'card') => {
    if (cart.length === 0) return setAlert({ visible: true, title: 'Carrito Vacío', message: 'Agrega productos antes de cobrar.', type: 'error' });
    if (method === 'cash' && Number(cashReceived) < total) return setAlert({ visible: true, title: 'Efectivo Insuficiente', message: 'El monto recibido es menor al total.', type: 'error' });

    setIsProcessing(true);
    const success = deductStock(cart);
    
    if (!success) {
      setIsProcessing(false);
      return setAlert({ visible: true, title: 'Sin Stock', message: 'Algún producto ya no tiene stock suficiente.', type: 'error' });
    }

    const sale = await registerSale({
      date: new Date().toISOString(),
      method,
      total,
      items: cart.map(c => ({ ...c, name: products.find(p => p.id === c.id)?.name, price: products.find(p => p.id === c.id)?.price })),
      status: 'completed',
      cashierId: user?.id,
      cashierName: user?.full_name,
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCart([]); setCashReceived(''); setIsProcessing(false);
    
    setAlert({ visible: true, title: 'Venta Exitosa', message: `Total: $${total}. ¿Generar ticket?`, type: 'success' });
    setTimeout(() => generateTicket(sale.id, total), 500);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>TIENDA</Text>
      </View>

      <ScrollView style={styles.productsList} showsVerticalScrollIndicator={false}>
        {products.map(p => (
          <View key={p.id} style={styles.productCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prodName}>{p.name}</Text>
              <Text style={styles.prodPrice}>${p.price} · Stock: {p.stock}</Text>
            </View>
            <TouchableOpacity style={styles.addBtn} onPress={() => addToCart(p.id)}>
              <Ionicons name="add" size={24} color="#0A0A0A" />
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      {cart.length > 0 && (
        <View style={styles.cartPanel}>
          <Text style={styles.cartTitle}>RESUMEN DE COMPRA</Text>
          <ScrollView style={{ maxHeight: 120 }}>
            {cart.map(item => {
              const p = products.find(prod => prod.id === item.id);
              return (
                <View key={item.id} style={styles.cartItem}>
                  <Text style={styles.cartItemText}>{item.quantity}x {p?.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15 }}>
                    <Text style={styles.cartItemPrice}>${(p?.price || 0) * item.quantity}</Text>
                    <TouchableOpacity onPress={() => removeFromCart(item.id)}>
                      <Ionicons name="remove-circle" size={24} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TOTAL:</Text>
            <Text style={styles.totalValue}>${total}</Text>
          </View>

          <View style={styles.cashRow}>
            <TextInput 
              style={styles.cashInput} 
              placeholder="Efectivo recibido" 
              placeholderTextColor="#666" 
              keyboardType="numeric"
              value={cashReceived}
              onChangeText={setCashReceived}
            />
            <Text style={styles.changeText}>Cambio: ${change}</Text>
          </View>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.cashBtn} onPress={() => handleCheckout('cash')} disabled={isProcessing}>
              <Ionicons name="cash" size={20} color="#0A0A0A" />
              <Text style={styles.btnText}>EFECTIVO</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cardBtn} onPress={() => handleCheckout('card')} disabled={isProcessing}>
              <Ionicons name="card" size={20} color="#FFF" />
              <Text style={[styles.btnText, { color: '#FFF' }]}>TARJETA</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      <CustomAlert visible={alert.visible} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert(p => ({ ...p, visible: false }))} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', padding: 20 },
  header: { marginTop: 40, marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '900', color: '#FFF', letterSpacing: 2 },
  productsList: { flex: 1, marginBottom: 10 },
  productCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111', padding: 15, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  prodName: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  prodPrice: { color: '#FFD700', fontSize: 13, marginTop: 4 },
  addBtn: { backgroundColor: '#FFD700', padding: 8, borderRadius: 10 },
  cartPanel: { backgroundColor: '#111', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: '#333' },
  cartTitle: { color: '#666', fontSize: 11, fontWeight: 'bold', letterSpacing: 1, marginBottom: 10 },
  cartItem: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  cartItemText: { color: '#FFF', fontSize: 14 },
  cartItemPrice: { color: '#4ADE80', fontWeight: 'bold' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15, borderTopWidth: 1, borderTopColor: '#333', paddingTop: 15 },
  totalLabel: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  totalValue: { color: '#FFF', fontSize: 22, fontWeight: '900' },
  cashRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 15 },
  cashInput: { flex: 1, backgroundColor: '#050505', color: '#FFF', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#333', marginRight: 10 },
  changeText: { color: '#4ADE80', fontWeight: 'bold', fontSize: 14 },
  btnRow: { flexDirection: 'row', gap: 10 },
  cashBtn: { flex: 1, flexDirection: 'row', backgroundColor: '#FFD700', padding: 15, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 5 },
  cardBtn: { flex: 1, flexDirection: 'row', backgroundColor: '#333', padding: 15, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 5 },
  btnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 13 },
});
