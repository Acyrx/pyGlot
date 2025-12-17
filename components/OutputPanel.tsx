import React from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { Terminal, AlertCircle, Trash2 } from 'lucide-react-native';

interface OutputPanelProps {
  output: string;
  error: string;
  isRunning: boolean;
  onClear: () => void;
}

export default function OutputPanel({ output, error, isRunning, onClear }: OutputPanelProps) {
  const isEmpty = !output && !error && !isRunning;

  if (isEmpty) {
    return (
      <View className="flex-1 items-center justify-center rounded-lg border border-slate-700 bg-slate-900">
        <Terminal size={28} color="#64748b" />
        <Text className="mt-2 text-sm text-slate-500">Run your code to see output</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-2">
        <View className="flex-row items-center gap-2">
          <Terminal size={14} color="#94a3b8" />
          <Text className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Console Output
          </Text>
          {isRunning && <View className="h-2 w-2 rounded-full bg-yellow-400" />}
        </View>

        <Pressable onPress={onClear} className="rounded p-1 hover:bg-slate-800">
          <Trash2 size={14} color="#94a3b8" />
        </Pressable>
      </View>

      {/* Body */}
      <ScrollView className="flex-1 px-3 py-2">
        {output && (
          <Text className="whitespace-pre-wrap font-mono text-sm text-slate-200">{output}</Text>
        )}

        {error && (
          <View className="mt-3 border-t border-red-900/40 pt-3">
            <View className="mb-1 flex-row items-center gap-1">
              <AlertCircle size={14} color="#f87171" />
              <Text className="text-xs font-bold text-red-300">Error</Text>
            </View>
            <Text className="whitespace-pre-wrap font-mono text-sm text-red-400">{error}</Text>
          </View>
        )}

        {!output && !error && isRunning && (
          <Text className="italic text-slate-500">Executing…</Text>
        )}
      </ScrollView>
    </View>
  );
}
