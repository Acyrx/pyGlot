import React, { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView } from 'react-native';
import { Play, Wand2, Bug, GraduationCap, Copy, Check, Eye } from 'lucide-react-native';

interface CodeEditorProps {
  code: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  onFormat?: () => void;
  onDebug?: () => void;
  onReview?: () => void;
  onExplainLine?: (line: string, lineNumber: number) => void;
  isRunning?: boolean;
  isTeacherModeActive?: boolean;
}

export default function CodeEditor({
  code,
  onChange,
  onRun,
  onFormat,
  onDebug,
  onReview,
  onExplainLine,
  isRunning = false,
  isTeacherModeActive = false,
}: CodeEditorProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);

  const lines = code.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 1500);
    } catch {}
  };

  return (
    <View className="flex-1 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
      {/* Toolbar */}
      <View className="flex-row flex-wrap gap-2 border-b border-slate-700 bg-slate-800 p-2">
        {onRun && (
          <Pressable
            onPress={onRun}
            className="flex-row items-center gap-1 rounded-md bg-green-600 px-3 py-1.5">
            <Play size={14} color="white" />
            <Text className="text-xs text-white">{isRunning ? 'Running…' : 'Run'}</Text>
          </Pressable>
        )}

        {onFormat && (
          <Pressable
            onPress={onFormat}
            className="flex-row items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5">
            <Wand2 size={14} color="white" />
            <Text className="text-xs text-white">Format</Text>
          </Pressable>
        )}

        {onReview && (
          <Pressable
            onPress={onReview}
            className="flex-row items-center gap-1 rounded-md bg-purple-600 px-3 py-1.5">
            <GraduationCap size={14} color="white" />
            <Text className="text-xs text-white">Review</Text>
          </Pressable>
        )}

        {onDebug && (
          <Pressable
            onPress={onDebug}
            className="flex-row items-center gap-1 rounded-md bg-orange-600 px-3 py-1.5">
            <Bug size={14} color="white" />
            <Text className="text-xs text-white">Debug</Text>
          </Pressable>
        )}

        <Pressable
          onPress={handleCopy}
          className="flex-row items-center gap-1 rounded-md bg-slate-700 px-3 py-1.5">
          {isCopied ? (
            <>
              <Check size={14} color="#4ade80" />
              <Text className="text-xs text-green-400">Copied</Text>
            </>
          ) : (
            <>
              <Copy size={14} color="white" />
              <Text className="text-xs text-white">Copy</Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Editor */}
      <ScrollView className="flex-1 px-3 py-4">
        {lines.map((line, index) => (
          <Pressable
            key={index}
            onPress={() => {
              setSelectedLine(index);
              if (isTeacherModeActive && onExplainLine) {
                onExplainLine(line, index + 1);
              }
            }}
            className={`flex-row items-start rounded px-2 py-1
              ${selectedLine === index ? 'bg-slate-700/60' : ''}
            `}>
            <Text className="mr-2 w-8 text-right text-xs text-slate-500">{index + 1}</Text>
            <Text className="font-mono text-sm text-slate-100">{line || ' '}</Text>

            {isTeacherModeActive && selectedLine === index && (
              <Eye size={14} color="#818cf8" className="ml-2" />
            )}
          </Pressable>
        ))}

        {/* Editable input (hidden but functional) */}
        <TextInput
          value={code}
          onChangeText={onChange}
          multiline
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          className="absolute opacity-0"
        />
      </ScrollView>
    </View>
  );
}
