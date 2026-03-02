import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Camera, CameraView, useCameraPermissions } from 'expo-camera';

export default function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  if (!permission) {
    return (
      <View className="flex-1 bg-black items-center justify-center">
        <Text className="text-white">Loading...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View className="flex-1 bg-white items-center justify-center p-6">
        <Text className="text-6xl mb-4">📷</Text>
        <Text className="text-xl font-bold text-gray-900 text-center mb-2">
          Camera Permission Required
        </Text>
        <Text className="text-gray-500 text-center mb-6">
          We need camera access to scan QR codes for device pairing.
        </Text>
        <TouchableOpacity
          className="bg-primary-500 px-8 py-4 rounded-xl"
          onPress={requestPermission}
        >
          <Text className="text-white font-bold">Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleBarCodeScanned = ({ type, data }: { type: string; data: string }) => {
    if (scanned) return;
    setScanned(true);

    // Try to parse QR code data
    try {
      const qrData = JSON.parse(data);
      
      if (qrData.deviceId && qrData.publicKey) {
        Alert.alert(
          'Device Found',
          `Device ID: ${qrData.deviceId}\n\nDo you want to pair this device?`,
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => setScanned(false),
            },
            {
              text: 'Pair Device',
              onPress: () => {
                // TODO: Pair device via API
                Alert.alert('Success', 'Device paired successfully!', [
                  { text: 'OK', onPress: () => router.back() },
                ]);
              },
            },
          ]
        );
      } else {
        Alert.alert('Invalid QR Code', 'This QR code is not a valid device.', [
          { text: 'OK', onPress: () => setScanned(false) },
        ]);
      }
    } catch (error) {
      Alert.alert('Invalid QR Code', 'Could not parse QR code data.', [
        { text: 'OK', onPress: () => setScanned(false) },
      ]);
    }
  };

  return (
    <View className="flex-1 bg-black">
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
      />

      {/* Overlay */}
      <View className="flex-1 items-center justify-center">
        {/* Scanner frame */}
        <View className="w-64 h-64 border-2 border-white rounded-3xl">
          {/* Corner decorations */}
          <View className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-primary-500 rounded-tl-xl" />
          <View className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-primary-500 rounded-tr-xl" />
          <View className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-primary-500 rounded-bl-xl" />
          <View className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-primary-500 rounded-br-xl" />
        </View>

        <Text className="text-white text-center mt-6 px-8">
          Position the QR code from your IoT device within the frame
        </Text>
      </View>

      {/* Bottom controls */}
      <View className="absolute bottom-0 left-0 right-0 p-6 pb-12">
        <TouchableOpacity
          className="bg-white/20 py-4 rounded-xl items-center"
          onPress={() => router.back()}
        >
          <Text className="text-white font-bold">Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
