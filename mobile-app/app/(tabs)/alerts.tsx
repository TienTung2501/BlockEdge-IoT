import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRealtimeStore } from '@/stores/realtime';
import { formatRelativeTime } from '@/lib/utils';

export default function AlertsScreen() {
  const { alerts, markAlertRead, clearAlerts } = useRealtimeStore();

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'error':
        return '🔴';
      case 'warning':
        return '🟡';
      case 'info':
        return '🔵';
      default:
        return '⚪';
    }
  };

  const getAlertColor = (type: string) => {
    switch (type) {
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      case 'info':
        return 'bg-blue-50 border-blue-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <View className="flex-1 bg-gray-100">
      {/* Header */}
      <View className="bg-white px-4 py-3 flex-row items-center justify-between border-b border-gray-200">
        <View>
          <Text className="text-lg font-bold text-gray-900">
            {unreadCount > 0 ? `${unreadCount} Unread` : 'All Alerts'}
          </Text>
          <Text className="text-gray-500 text-sm">{alerts.length} total alerts</Text>
        </View>
        {alerts.length > 0 && (
          <TouchableOpacity
            className="px-4 py-2 bg-gray-100 rounded-lg"
            onPress={clearAlerts}
          >
            <Text className="text-gray-600 font-medium">Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView className="flex-1 p-4">
        {alerts.length === 0 ? (
          <View className="flex-1 items-center justify-center py-20">
            <Text className="text-6xl mb-4">🔔</Text>
            <Text className="text-gray-900 font-bold text-xl">No Alerts</Text>
            <Text className="text-gray-500 mt-2 text-center">
              You're all caught up! No alerts to display.
            </Text>
          </View>
        ) : (
          alerts.map((alert) => (
            <TouchableOpacity
              key={alert.id}
              className={`rounded-xl p-4 mb-3 border ${getAlertColor(alert.alertType)} ${
                alert.read ? 'opacity-60' : ''
              }`}
              onPress={() => markAlertRead(alert.id)}
              activeOpacity={0.7}
            >
              <View className="flex-row items-start">
                <Text className="text-2xl mr-3">{getAlertIcon(alert.alertType)}</Text>
                <View className="flex-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-gray-900 font-bold">{alert.alertType.toUpperCase()}</Text>
                    {!alert.read && (
                      <View className="w-2 h-2 bg-blue-500 rounded-full" />
                    )}
                  </View>
                  <Text className="text-gray-700 mt-1">{alert.message}</Text>
                  <View className="flex-row items-center justify-between mt-2">
                    <Text className="text-gray-500 text-sm">Device: {alert.deviceId}</Text>
                    <Text className="text-gray-400 text-xs">
                      {formatRelativeTime(alert.timestamp)}
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}
