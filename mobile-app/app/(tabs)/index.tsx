import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRealtimeStore } from '@/stores/realtime';

// Mock stats
const mockStats = {
  totalDevices: 156,
  activeDevices: 142,
  totalEdgeServers: 8,
  activeEdgeServers: 7,
  alertsCount: 3,
};

export default function DashboardScreen() {
  const router = useRouter();
  const { connected, alerts } = useRealtimeStore();

  const { data: stats, isLoading, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => mockStats,
  });

  const unreadAlerts = alerts.filter((a) => !a.read);

  const statCards = [
    {
      title: 'Devices',
      value: stats?.totalDevices || 0,
      subtitle: `${stats?.activeDevices || 0} active`,
      icon: '📱',
      color: 'bg-blue-500',
    },
    {
      title: 'Edge Servers',
      value: stats?.totalEdgeServers || 0,
      subtitle: `${stats?.activeEdgeServers || 0} online`,
      icon: '🖥️',
      color: 'bg-green-500',
    },
    {
      title: 'Alerts',
      value: unreadAlerts.length,
      subtitle: 'unread',
      icon: '🔔',
      color: unreadAlerts.length > 0 ? 'bg-red-500' : 'bg-gray-500',
    },
    {
      title: 'Connection',
      value: connected ? 'Online' : 'Offline',
      subtitle: 'Status',
      icon: connected ? '🟢' : '🔴',
      color: connected ? 'bg-green-500' : 'bg-red-500',
    },
  ];

  return (
    <ScrollView
      className="flex-1 bg-gray-100"
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={refetch} />
      }
    >
      <View className="p-4">
        {/* Welcome message */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-gray-900">Welcome back!</Text>
          <Text className="text-gray-500 mt-1">
            Here's what's happening with your IoT devices.
          </Text>
        </View>

        {/* Stats grid */}
        <View className="flex-row flex-wrap -mx-2">
          {statCards.map((card) => (
            <View key={card.title} className="w-1/2 px-2 mb-4">
              <View className="bg-white rounded-2xl p-4 shadow-sm">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-3xl">{card.icon}</Text>
                  <View className={`w-3 h-3 rounded-full ${card.color}`} />
                </View>
                <Text className="text-2xl font-bold text-gray-900">{card.value}</Text>
                <Text className="text-gray-500 text-sm">{card.title}</Text>
                <Text className="text-gray-400 text-xs">{card.subtitle}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Quick actions */}
        <View className="bg-white rounded-2xl p-4 shadow-sm mb-4">
          <Text className="text-lg font-bold text-gray-900 mb-4">Quick Actions</Text>
          <View className="flex-row justify-between">
            <TouchableOpacity
              className="items-center"
              onPress={() => router.push('/devices')}
            >
              <View className="w-14 h-14 bg-blue-100 rounded-xl items-center justify-center mb-2">
                <Text className="text-2xl">📱</Text>
              </View>
              <Text className="text-xs text-gray-600">Devices</Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="items-center"
              onPress={() => router.push('/scan')}
            >
              <View className="w-14 h-14 bg-purple-100 rounded-xl items-center justify-center mb-2">
                <Text className="text-2xl">📷</Text>
              </View>
              <Text className="text-xs text-gray-600">Scan QR</Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="items-center"
              onPress={() => router.push('/alerts')}
            >
              <View className="w-14 h-14 bg-red-100 rounded-xl items-center justify-center mb-2">
                <Text className="text-2xl">🔔</Text>
              </View>
              <Text className="text-xs text-gray-600">Alerts</Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="items-center"
              onPress={() => router.push('/profile')}
            >
              <View className="w-14 h-14 bg-green-100 rounded-xl items-center justify-center mb-2">
                <Text className="text-2xl">⚙️</Text>
              </View>
              <Text className="text-xs text-gray-600">Settings</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent alerts */}
        {unreadAlerts.length > 0 && (
          <View className="bg-white rounded-2xl p-4 shadow-sm">
            <Text className="text-lg font-bold text-gray-900 mb-4">Recent Alerts</Text>
            {unreadAlerts.slice(0, 3).map((alert) => (
              <View
                key={alert.id}
                className="flex-row items-center p-3 bg-red-50 rounded-xl mb-2"
              >
                <Text className="text-xl mr-3">⚠️</Text>
                <View className="flex-1">
                  <Text className="text-gray-900 font-medium">{alert.message}</Text>
                  <Text className="text-gray-500 text-sm">{alert.deviceId}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
