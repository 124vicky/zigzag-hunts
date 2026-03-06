import { useRef, useState } from 'react';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as Network from 'expo-network';

type PreviousPing = {
  lat: number;
  lng: number;
  recordedAt: string;
  accuracyM: number;
  motionConfidence?: number;
};

export function useAntiCheatSignals() {
  const bootTsRef = useRef<number>(Date.now());
  const [submittedLat, setSubmittedLat] = useState('-1.286389');
  const [submittedLng, setSubmittedLng] = useState('36.817223');
  const [accuracyM, setAccuracyM] = useState('15');
  const [mockLocationDetected, setMockLocationDetected] = useState<boolean | null>(null);
  const [previousPing, setPreviousPing] = useState<PreviousPing | null>(null);
  const [batteryLevelPct, setBatteryLevelPct] = useState<number | null>(null);
  const [networkType, setNetworkType] = useState<string>('unknown');
  const [appIntegrityVerdict, setAppIntegrityVerdict] = useState<string>(__DEV__ ? 'debug' : 'unknown');
  const [deviceUptimeSecs, setDeviceUptimeSecs] = useState<number>(0);

  const captureDeviceSignals = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Location permission denied.');
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced
    });

    const nextLat = position.coords.latitude;
    const nextLng = position.coords.longitude;
    const nextAccuracy = position.coords.accuracy ?? 20;
    const mocked = (position as { mocked?: boolean }).mocked ?? null;
    const recordedAt = new Date(position.timestamp).toISOString();

    const prevLat = Number(submittedLat);
    const prevLng = Number(submittedLng);
    const prevAccuracy = Number(accuracyM);
    if (Number.isFinite(prevLat) && Number.isFinite(prevLng) && Number.isFinite(prevAccuracy)) {
      setPreviousPing({
        lat: prevLat,
        lng: prevLng,
        recordedAt: new Date().toISOString(),
        accuracyM: prevAccuracy,
        motionConfidence: 0.8
      });
    }

    setSubmittedLat(nextLat.toString());
    setSubmittedLng(nextLng.toString());
    setAccuracyM(Math.round(nextAccuracy).toString());
    setMockLocationDetected(mocked);

    const batteryLevel = await Battery.getBatteryLevelAsync();
    if (Number.isFinite(batteryLevel)) {
      setBatteryLevelPct(Math.round(batteryLevel * 100));
    }

    const netState = await Network.getNetworkStateAsync();
    const netType = netState.type ? String(netState.type).toLowerCase() : 'unknown';
    setNetworkType(netType);

    const uptime = Math.max(0, Math.round((Date.now() - bootTsRef.current) / 1000));
    setDeviceUptimeSecs(uptime);

    if (!previousPing) {
      setPreviousPing({
        lat: nextLat,
        lng: nextLng,
        recordedAt,
        accuracyM: nextAccuracy,
        motionConfidence: 0.8
      });
    }
  };

  const buildSubmitPayload = (mediaUrl: string, mediaCapturedAt: string | null) => {
    const lat = Number(submittedLat);
    const lng = Number(submittedLng);
    const accuracy = Number(accuracyM);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(accuracy)) {
      throw new Error('Latitude, longitude, and accuracy must be numeric.');
    }

    return {
      mediaUrl,
      submittedLat: lat,
      submittedLng: lng,
      accuracyM: accuracy,
      motionConfidence: 0.8,
      previousPing: previousPing ?? undefined,
      antiCheat: {
        mockLocationDetected: mockLocationDetected ?? undefined,
        exifCapturedAt: mediaCapturedAt ?? undefined,
        screenshotDetected: false,
        aiGeneratedSuspected: false,
        clientIntegrityCompromised: false,
        mediaReuseCount: 0,
        batteryLevelPct: batteryLevelPct ?? undefined,
        networkType,
        appIntegrityVerdict,
        deviceUptimeSecs
      }
    };
  };

  return {
    submittedLat,
    setSubmittedLat,
    submittedLng,
    setSubmittedLng,
    accuracyM,
    setAccuracyM,
    mockLocationDetected,
    previousPing,
    batteryLevelPct,
    networkType,
    appIntegrityVerdict,
    setAppIntegrityVerdict,
    deviceUptimeSecs,
    captureDeviceSignals,
    buildSubmitPayload
  };
}
