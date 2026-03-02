import { View, Text, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getStatusColor, formatRelativeTime, formatDate } from '@/lib/utils';
import type { Device, SensorData } from '@/types';

const { width } = Dimensions.get('window');

// Mock device
const mockDevice: Device = {
  id: '1',
  deviceId: 'ESP32-001',
  name: 'Temperature Sensor A1',
  type: 'SENSOR',
  status: 'ACTIVE',
  edgeServerId: 'edge-1',
  publicKey: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890',
  metadata: {
    location: 'Building A, Floor 1',
    firmware: 'v1.2.3',
    manufacturer: 'ESP32',
  },
  lastSeenAt: new Date().toISOString(),
  createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  updatedAt: new Date().toISOString(),
};

// Mock sensor data
const generateMockData = (): { value: number; timestamp: string }[] => {
  const data = [];
  for (let i = 24; i >= 0; i--) {
    data.push({
      value: 20 + Math.random() * 10,
      timestamp: new Date(Date.now() - i * 60 * 60 * 1000).toISOString(),
    });
  }
  return data;
};

export default function DeviceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const { data: device = mockDevice, isLoading } = useQuery({
    queryKey: ['device', id],
    queryFn: async () => mockDevice,
  });

  const { data: sensorData = generateMockData() } = useQuery({
    queryKey: ['device-data', id],
    queryFn: generateMockData,
  });

  const statusColors = getStatusColor(device.status);
  const latestValue = sensorData[sensorData.length - 1]?.value.toFixed(1);

  const commands = [
    { icon: '🔄', title: 'Restart', action: 'restart' },
    { icon: '📊', title: 'Status', action: 'status' },
    { icon: '🔧', title: 'Calibrate', action: 'calibrate' },
    { icon: '📥', title: 'Update', action: 'update' },
  ];

  return (
    <ScrollView className="flex-1 bg-gray-100">
      {/* Device header */}
      <View className="bg-primary-500 p-6 pb-20">
        <View className="flex-row items-center">
          <View className="w-16 h-16 bg-white rounded-2xl items-center justify-center mr-4">
            <Text className="text-3xl">🌡️</Text>
          </View>
          <View className="flex-1">
            <Text className="text-white text-xl font-bold">{device.name}</Text>
            <Text className="text-white/80">{device.deviceId}</Text>
          </View>
          <View className={`px-3 py-1 rounded-full ${statusColors.bg}`}>
            <Text className={`text-sm font-medium ${statusColors.text}`}>
              {device.status}
            </Text>
          </View>
        </View>
      </View>

      {/* Current reading card */}
      <View className="bg-white mx-4 -mt-12 rounded-2xl p-6 shadow-lg">
        <Text className="text-gray-500 text-sm mb-2">Current Reading</Text>
        <View className="flex-row items-end">
          <Text className="text-5xl font-bold text-gray-900">{latestValue}</Text>
          <Text className="text-2xl text-gray-500 ml-1 mb-1">°C</Text>
        </View>
        <Text className="text-gray-400 text-sm mt-2">
          Last updated: {formatRelativeTime(sensorData[sensorData.length - 1]?.timestamp || new Date().toISOString())}
        </Text>
      </View>

      {/* Quick commands */}
      <View className="mx-4 mt-6">
        <Text className="text-gray-900 font-bold text-lg mb-3">Quick Commands</Text>
        <View className="flex-row">
          {commands.map((cmd) => (
            <TouchableOpacity
              key={cmd.action}
              className="flex-1 bg-white rounded-xl p-4 mr-2 items-center"
              activeOpacity={0.7}
            >
              <Text className="text-2xl mb-1">{cmd.icon}</Text>
              <Text className="text-gray-600 text-xs">{cmd.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Device info */}
      <View className="mx-4 mt-6 bg-white rounded-2xl p-4">
        <Text className="text-gray-900 font-bold text-lg mb-4">Device Information</Text>
        
        <View className="flex-row border-b border-gray-100 py-3">
          <Text className="text-gray-500 w-1/3">Type</Text>
          <Text className="text-gray-900 flex-1">{device.type}</Text>
        </View>
        
        <View className="flex-row border-b border-gray-100 py-3">
          <Text className="text-gray-500 w-1/3">Edge Server</Text>
          <Text className="text-gray-900 flex-1">{device.edgeServerId}</Text>
        </View>
        
        <View className="flex-row border-b border-gray-100 py-3">
          <Text className="text-gray-500 w-1/3">Location</Text>
          <Text className="text-gray-900 flex-1">
            {(device.metadata as Record<string, string>).location || 'Unknown'}
          </Text>
        </View>
        
        <View className="flex-row border-b border-gray-100 py-3">
          <Text className="text-gray-500 w-1/3">Firmware</Text>
          <Text className="text-gray-900 flex-1">
            {(device.metadata as Record<string, string>).firmware || 'Unknown'}
          </Text>
        </View>
        
        <View className="flex-row border-b border-gray-100 py-3">
          <Text className="text-gray-500 w-1/3">Last Seen</Text>
          <Text className="text-gray-900 flex-1">
            {device.lastSeenAt ? formatRelativeTime(device.lastSeenAt) : 'Never'}
          </Text>
        </View>
        
        <View className="flex-row py-3">
          <Text className="text-gray-500 w-1/3">Created</Text>
          <Text className="text-gray-900 flex-1">{formatDate(device.createdAt, 'PP')}</Text>
        </View>
      </View>

      {/* Public key */}
      <View className="mx-4 mt-6 mb-8 bg-white rounded-2xl p-4">
        <Text className="text-gray-900 font-bold text-lg mb-3">Public Key (Ed25519)</Text>
        <View className="bg-gray-100 p-3 rounded-xl">
          <Text className="text-gray-600 font-mono text-xs" selectable>
            {device.publicKey}
          </Text>
        </View>
        <TouchableOpacity className="mt-3 bg-primary-500 py-3 rounded-xl items-center">
          <Text className="text-white font-medium">Copy Public Key</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
