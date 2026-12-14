import { useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, View, Text, ActivityIndicator, StyleSheet, StatusBar } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '../../context/AuthContext';
import NetInfo from '@react-native-community/netinfo';
import LoginScreen from './login';
import UpdateWall from '../../components/UpdateWall';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function resolveIconColor(color: unknown): string | undefined {
  return typeof color === 'string' ? color : undefined;
}

function AppLayout() {


  const { user, isLoaded } = useAuth();

  useEffect(() => {
    const timer = setTimeout(() => { SplashScreen.hideAsync().catch(() => {}); }, 2500);
    if (isLoaded) { clearTimeout(timer); SplashScreen.hideAsync().catch(() => {}); }
    return () => clearTimeout(timer);
  }, [isLoaded]);

  useEffect(() => {
    // Forzar que el splash se muestre al menos 3 segundos
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 3000);
    return () => clearTimeout(timer);
  }, []);
  
  useEffect(() => {
    const setupNotifications = async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('origin-promos', {
          name: 'Promos y Alertas ORIGIN',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
        }).catch(() => {});
      }
      await Notifications.requestPermissionsAsync().catch(() => {});
    };
    setupNotifications();
  }, []);

  if (!isLoaded) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashTitle}>ORIGIN</Text>
        <Text style={styles.splashSubtitle}>— TRAINING CLUB —</Text>
        <ActivityIndicator size="large" color="#FFD700" />
      </View>
    );
  }

  if (!user) return <LoginScreen />;

  const isCoachCaja = user.role === 'coach_caja';

  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: '#050505',
          borderTopColor: '#1A1A1A',
          borderTopWidth: 1,
          height: 75,
          paddingBottom: 15,
          paddingTop: 10,
          elevation: 0,
        },
        tabBarActiveTintColor: '#FFD700',
        tabBarInactiveTintColor: '#444',
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '900',
          letterSpacing: 1,
        },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          href: '/',
          tabBarIcon: ({ color }) => (
            <Ionicons name="home" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="classes"
        options={{
          title: 'Clases',
          href: user.role === 'user' || user.role === 'admin' || isCoachCaja ? '/classes' : null,
          tabBarIcon: ({ color }) => (
            <Ionicons name="calendar" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Panel',
          href: user.role === 'admin' ? '/dashboard' : null,
          tabBarIcon: ({ color }) => (
            <Ionicons name="bar-chart" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Stock',
          href: user.role === 'admin' ? '/inventory' : null,
          tabBarIcon: ({ color }) => (
            <Ionicons name="cube" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: 'Tienda',
          href: user.role === 'user' || isCoachCaja ? '/sales' : null,
          tabBarIcon: ({ color }) => (
            <Ionicons name="cart" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="routine"
        options={{
          title: 'Rutinas',
          href: user.role === 'user' || user.role === 'admin' || isCoachCaja ? '/routine' : null,
          tabBarIcon: ({ color }) => (
            <Ionicons name="barbell" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Cuenta',
          tabBarIcon: ({ color }) => (
            <Ionicons name="person" size={24} color={resolveIconColor(color)} />
          ),
        }}
      />

      {/* Rutas ocultas */}
      <Tabs.Screen name="newsletter" options={{ href: user.membership?.plan !== 'N/A' && user.membership?.plan !== 'Coach' ? '/newsletter' : null }} />
      <Tabs.Screen name="login" options={{ href: null }} />
    </Tabs>
  );
}

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  
  return (
    <UpdateWall>
      <AuthProvider>
      
      <AppLayout />
    </AuthProvider>
    </UpdateWall>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashTitle: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 5,
  },
  splashSubtitle: {
    fontSize: 12,
    color: '#FFD700',
    letterSpacing: 8,
    marginTop: 5,
    marginBottom: 40,
  },
});
