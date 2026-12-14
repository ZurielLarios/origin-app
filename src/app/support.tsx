import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

export default function SupportScreen() {
  const router = useRouter();

  const handleContact = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const phone = '522463351677'; // Código de México +52
    const url = `whatsapp://send?phone=${phone}&text=Hola Praxify, necesito soporte técnico para la app de Gym Origin.`;
    
    Linking.canOpenURL(url).then((supported) => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Alert.alert('Error', 'WhatsApp no está instalado en este dispositivo.');
      }
    });
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFD700" />
        </TouchableOpacity>
        <Text style={styles.title}>SOPORTE Y CONTRATO</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>DATOS DEL PROVEEDOR</Text>
        <Text style={styles.label}>Empresa:</Text>
        <Text style={styles.value}>Praxify</Text>
        <Text style={styles.label}>Representante:</Text>
        <Text style={styles.value}>Zayra Marisol Rodríguez Campos</Text>
        <Text style={styles.label}>Contacto Oficial:</Text>
        <Text style={styles.value}>246 335 1677</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>DATOS DEL CLIENTE</Text>
        <Text style={styles.label}>Gimnasio:</Text>
        <Text style={styles.value}>Gym Origin</Text>
        <Text style={styles.label}>Administrador:</Text>
        <Text style={styles.value}>C. Mario Ruiz</Text>
        <Text style={styles.label}>Fecha de celebración:</Text>
        <Text style={styles.value}>5 de diciembre de 2026</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>DETALLES FINANCIEROS</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Monto Total:</Text>
          <Text style={styles.amount}>$5,000.00 MXN</Text>
        </View>
        <Text style={styles.smallText}>Pago único sin rentas mensuales.</Text>
        <Text style={styles.label}>Calendario de Pagos:</Text>
        <Text style={styles.bullet}>• 1er Pago: 5 de diciembre de 2026</Text>
        <Text style={styles.bullet}>• 2do Pago: 7 de diciembre de 2026</Text>
        <Text style={styles.bullet}>• 3er Pago (Liquidación): 31 de diciembre de 2026</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>MÓDULOS INCLUIDOS</Text>
        <Text style={styles.subTitle}>1. Aplicación Base ($3,500)</Text>
        <Text style={styles.bullet}>• Panel de Administración y Coaches.</Text>
        <Text style={styles.bullet}>• Catálogo de membresías y productos.</Text>
        <Text style={styles.bullet}>• Redes sociales y WhatsApp.</Text>
        <Text style={styles.bullet}>• Hosting web de descarga.</Text>

        <Text style={[styles.subTitle, { marginTop: 12 }]}>2. Paquete Plus ($1,500)</Text>
        <Text style={styles.bullet}>• Sistema de rachas y gamificación.</Text>
        <Text style={styles.bullet}>• Rutinas personalizadas.</Text>
        <Text style={styles.bullet}>• Validaciones internas.</Text>
        <Text style={styles.bullet}>• Diseño personalizado.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>GARANTÍA Y SOPORTE</Text>
        <Text style={styles.value}>1 año completo de soporte técnico y mantenimiento preventivo gratuito, contado a partir de la puesta en marcha.</Text>
      </View>

      <TouchableOpacity style={styles.contactBtn} onPress={handleContact}>
        <Ionicons name="logo-whatsapp" size={24} color="#0A0A0A" />
        <Text style={styles.contactBtnText}>CONTACTAR A SOPORTE</Text>
      </TouchableOpacity>
      
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', marginTop: 40, marginBottom: 20 },
  backBtn: { marginRight: 15 },
  title: { fontSize: 20, fontWeight: '900', color: '#FFF', letterSpacing: 1 },
  card: { backgroundColor: '#141414', padding: 16, borderRadius: 15, marginBottom: 15, borderWidth: 1, borderColor: '#222' },
  sectionTitle: { color: '#FFD700', fontSize: 13, fontWeight: '900', letterSpacing: 1, marginBottom: 10 },
  subTitle: { color: '#FFF', fontSize: 13, fontWeight: 'bold', marginBottom: 6 },
  label: { color: '#888', fontSize: 12, marginTop: 4 },
  value: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  amount: { color: '#4ADE80', fontSize: 18, fontWeight: '900' },
  smallText: { color: '#666', fontSize: 11, marginBottom: 10, fontStyle: 'italic' },
  bullet: { color: '#CCC', fontSize: 13, marginBottom: 4, marginLeft: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  contactBtn: { flexDirection: 'row', backgroundColor: '#FFD700', padding: 16, borderRadius: 15, alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 10 },
  contactBtnText: { color: '#0A0A0A', fontWeight: '900', fontSize: 14, letterSpacing: 1 },
});
