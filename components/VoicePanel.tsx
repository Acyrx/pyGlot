import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Mic, MicOff, Activity, AlertCircle, Cpu, Volume2, Command } from 'lucide-react-native';

import { useLiveApi } from '../hooks/useLiveApi';
import { LiveConnectionState, VoiceCommand, Language } from '../types';
import AudioVisualizer from './AudioVisualizer';

interface VoicePanelProps {
  currentCode: string;
  language: Language;
  onExecuteCommand?: (command: VoiceCommand) => void;
  onCodeUpdate?: (newCode: string) => void;
  onCodeExecution?: (output: string, error: string, type: 'text' | 'html') => void;
}

export default function VoicePanel({
  currentCode,
  language,
  onExecuteCommand,
  onCodeUpdate,
  onCodeExecution,
}: VoicePanelProps) {
  const { connect, disconnect, connectionState, error, volume, isProcessing } = useLiveApi(
    currentCode,
    language,
    onExecuteCommand,
    onCodeUpdate,
    onCodeExecution
  );

  const isConnected = connectionState === LiveConnectionState.CONNECTED;
  const isConnecting = connectionState === LiveConnectionState.CONNECTING;
  const isError = connectionState === LiveConnectionState.ERROR;
  const isSpeaking = volume.output > 0.01;
  const isListening = volume.input > 0.01;

  const handleToggle = () => {
    if (isConnected || isConnecting) disconnect();
    else connect();
  };

  const getStatus = () => {
    if (isError) return { text: 'Connection Failed', color: 'text-red-400', Icon: AlertCircle };
    if (isConnecting) return { text: 'Connecting…', color: 'text-slate-400', Icon: Activity };
    if (isConnected) {
      if (isSpeaking) return { text: 'Teacher Speaking', color: 'text-indigo-400', Icon: Volume2 };
      if (isProcessing) return { text: 'Thinking…', color: 'text-yellow-400', Icon: Cpu };
      if (isListening) return { text: 'Listening…', color: 'text-green-400', Icon: Mic };
      return { text: 'Ready', color: 'text-slate-400', Icon: Activity };
    }
    return { text: 'Tap to start', color: 'text-slate-500', Icon: Mic };
  };

  const status = getStatus();
  const StatusIcon = status.Icon;

  return (
    <View className="flex-1 items-center justify-center space-y-8 rounded-lg border border-slate-700 bg-slate-900 p-6">
      {/* Header */}
      <View className="items-center space-y-2">
        <View className="flex-row items-center gap-2">
          <Activity size={20} color={isConnected ? '#4ade80' : '#64748b'} />
          <Text className="text-xl font-bold text-white">Live Teacher</Text>
        </View>

        <Text className="max-w-xs text-center text-sm text-slate-400">
          Ask something like “Teach me Fibonacci” and I’ll write the code.
        </Text>
      </View>

      {/* Visualizer */}
      <View className="relative w-full max-w-sm">
        <AudioVisualizer
          isActive={isConnected}
          inputVolume={volume.input}
          outputVolume={volume.output}
        />

        {isProcessing && (
          <View className="absolute right-1 top-1">
            <Cpu size={14} color="#facc15" />
          </View>
        )}
      </View>

      {/* Mic Button */}
      <View className="items-center gap-4">
        <Pressable
          disabled={isConnecting}
          onPress={handleToggle}
          className={`h-20 w-20 items-center justify-center rounded-full
            ${isConnected ? 'bg-rose-500' : isConnecting ? 'bg-slate-700' : 'bg-indigo-600'}`}>
          {isConnected ? <MicOff size={32} color="white" /> : <Mic size={32} color="white" />}
        </Pressable>

        {/* Status */}
        <View className="flex-row items-center gap-2">
          <StatusIcon size={16} color="white" />
          <Text className={`${status.color} text-sm font-medium`}>{status.text}</Text>
          {isError && <Text className="ml-2 text-xs text-red-400">{error}</Text>}
        </View>
      </View>

      {/* Examples */}
      <View className="w-full max-w-xs rounded-lg border border-slate-700/50 bg-slate-800/50 p-4">
        <View className="mb-2 flex-row items-center gap-1">
          <Command size={12} color="#94a3b8" />
          <Text className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Try Asking
          </Text>
        </View>

        <Text className="text-xs text-slate-300">• Teach me Fibonacci</Text>
        <Text className="text-xs text-slate-300">• Write a sort function</Text>
        <Text className="text-xs text-slate-300">• Run this code and explain it</Text>
      </View>
    </View>
  );
}
