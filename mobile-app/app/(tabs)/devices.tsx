import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getStatusColor, formatRelativeTime } from '@/lib/utils';
import type { Device } from '@/types';

// Mock devices
const mockDevices: Device[] = [
  {
    id: '1',
    deviceId: 'ESP32-001',
    name: 'Temperature Sensor A1',
    type: 'SENSOR',
    status: 'ACTIVE',
    edgeServerId: 'edge-1',
    publicKey: 'a1b2c3...',
    metadata: { location: 'Building A, Floor 1' },
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    deviceId: 'RPI-002',
    name: 'Gateway Node B1',
    type: 'GATEWAY',
    status: 'ACTIVE',
    edgeServerId: 'edge-1',
    publicKey: 'b2c3d4...',
    metadata: { location: 'Building B, Floor 1' },
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    deviceId: 'ACT-003',
    name: 'Smart Actuator C1',
    type: 'ACTUATOR',
    status: 'INACTIVE',
    edgeServerId: 'edge-2',
    publicKey: 'c3d4e5...',
    metadata: { location: 'Building C, Floor 2' },
    lastSeenAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '4',
    deviceId: 'ESP32-004',
    name: 'Humidity Sensor D1',
    type: 'SENSOR',
    status: 'ACTIVE',
    edgeServerId: 'edge-1',
    publicKey: 'd4e5f6...',
    metadata: { location: 'Building D, Floor 1' },
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export default function DevicesScreen() {
  const router = useRouter();

  const { data: devices = mockDevices, isLoading, refetch } = useQuery({
    queryKey: ['devices'],
    queryFn: async () => mockDevices,
  });

  const getTypeIcon = (type: Device['type']) => {
    switch (type) {
      case 'SENSOR':
        return '🌡️';
      case 'ACTUATOR':
        return '⚙️';
      case 'GATEWAY':
        return '🌐';
      case 'EDGE':
        return '🖥️';
      default:
        return '📱';
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-gray-100"
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={refetch} />
      }
    >
      <View className="p-4">
        {/* Header stats */}
        <View className="flex-row mb-4">
          <View className="flex-1 bg-white rounded-xl p-3 mr-2">
            <Text className="text-gray-500 text-sm">Total</Text>
            <Text className="text-2xl font-bold text-gray-900">{devices.length}</Text>
          </View>
          <View className="flex-1 bg-white rounded-xl p-3 ml-2">
            <Text className="text-gray-500 text-sm">Active</Text>
            <Text className="text-2xl font-bold text-green-600">
              {devices.filter((d) => d.status === 'ACTIVE').length}
            </Text>
          </View>
        </View>

        {/* Device list */}
        {devices.map((device) => {
          const statusColors = getStatusColor(device.status);
          return (
            <TouchableOpacity
              key={device.id}
              className="bg-white rounded-2xl p-4 mb-3 shadow-sm"
              onPress={() => router.push(`/device/${device.id}`)}
              activeOpacity={0.7}
            >
              <View className="flex-row items-center">
                <View className="w-12 h-12 bg-gray-100 rounded-xl items-center justify-center mr-3">
                  <Text className="text-2xl">{getTypeIcon(device.type)}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-gray-900 font-bold">{device.name}</Text>
                  <Text className="text-gray-500 text-sm">{device.deviceId}</Text>
                </View>
                <View
                  className={`px-3 py-1 rounded-full ${statusColors.bg}`}
                >
                  <Text className={`text-xs font-medium ${statusColors.text}`}>
                    {device.status}
                  </Text>
                </View>
              </View>

              <View className="flex-row mt-3 pt-3 border-t border-gray-100">
                <View className="flex-1">
                  <Text className="text-gray-400 text-xs">Type</Text>
                  <Text className="text-gray-600 text-sm">{device.type}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-gray-400 text-xs">Last seen</Text>
                  <Text className="text-gray-600 text-sm">
                    {device.lastSeenAt
                      ? formatRelativeTime(device.lastSeenAt)
                      : 'Never'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}
