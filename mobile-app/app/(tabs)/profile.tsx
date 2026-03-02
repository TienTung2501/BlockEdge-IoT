import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/stores/auth';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const menuItems = [
    { icon: '👤', title: 'Edit Profile', onPress: () => {} },
    { icon: '🔔', title: 'Notifications', onPress: () => {} },
    { icon: '🔒', title: 'Security', onPress: () => {} },
    { icon: '🎨', title: 'Appearance', onPress: () => {} },
    { icon: '❓', title: 'Help & Support', onPress: () => {} },
    { icon: '📄', title: 'Terms of Service', onPress: () => {} },
    { icon: '🔏', title: 'Privacy Policy', onPress: () => {} },
  ];

  return (
    <ScrollView className="flex-1 bg-gray-100">
      {/* Profile header */}
      <View className="bg-primary-500 pt-8 pb-12 px-4">
        <View className="items-center">
          <View className="w-24 h-24 bg-white rounded-full items-center justify-center mb-4">
            <Text className="text-4xl">👤</Text>
          </View>
          <Text className="text-white text-xl font-bold">{user?.name || 'User'}</Text>
          <Text className="text-white/80">{user?.email}</Text>
          <View className="bg-white/20 px-3 py-1 rounded-full mt-2">
            <Text className="text-white text-sm">{user?.role || 'VIEWER'}</Text>
          </View>
        </View>
      </View>

      {/* Stats */}
      <View className="bg-white mx-4 -mt-6 rounded-2xl p-4 flex-row shadow-sm">
        <View className="flex-1 items-center border-r border-gray-100">
          <Text className="text-2xl font-bold text-gray-900">156</Text>
          <Text className="text-gray-500 text-sm">Devices</Text>
        </View>
        <View className="flex-1 items-center border-r border-gray-100">
          <Text className="text-2xl font-bold text-gray-900">24</Text>
          <Text className="text-gray-500 text-sm">Policies</Text>
        </View>
        <View className="flex-1 items-center">
          <Text className="text-2xl font-bold text-gray-900">47</Text>
          <Text className="text-gray-500 text-sm">Transactions</Text>
        </View>
      </View>

      {/* Menu items */}
      <View className="bg-white mx-4 mt-4 rounded-2xl overflow-hidden shadow-sm">
        {menuItems.map((item, index) => (
          <TouchableOpacity
            key={item.title}
            className={`flex-row items-center px-4 py-4 ${
              index < menuItems.length - 1 ? 'border-b border-gray-100' : ''
            }`}
            onPress={item.onPress}
            activeOpacity={0.7}
          >
            <Text className="text-xl mr-3">{item.icon}</Text>
            <Text className="flex-1 text-gray-900">{item.title}</Text>
            <Text className="text-gray-400">›</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Logout button */}
      <View className="mx-4 mt-4 mb-8">
        <TouchableOpacity
          className="bg-red-500 py-4 rounded-xl items-center"
          onPress={handleLogout}
        >
          <Text className="text-white font-bold text-lg">Logout</Text>
        </TouchableOpacity>
      </View>

      {/* App info */}
      <View className="items-center pb-8">
        <Text className="text-gray-400 text-sm">IoT Edge Mobile v1.0.0</Text>
        <Text className="text-gray-400 text-xs mt-1">
          Secure IoT Device Management
        </Text>
      </View>
    </ScrollView>
  );
}
