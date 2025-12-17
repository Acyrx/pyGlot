import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Code, MessageSquare, Mic, Map, BookMarked } from 'lucide-react-native';
import CodeEditor from '@/components/CodeEditor';
import OutputPanel from '@/components/OutputPanel';
import VoicePanel from '@/components/VoicePanel';
import { formatCode } from '@/services/geminiService';
import { runPythonCode } from '@/services/pyodideService';
import { Journey, VoiceCommand, Snippet } from '@/types';

const DEFAULT_CODE = `# Welcome to your AI Python Tutor

def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

print([fibonacci(i) for i in range(10)])
`;

type Tab = 'chat' | 'voice' | 'journeys' | 'library';

export default function App() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isTeacherMode, setIsTeacherMode] = useState(false);
  const [snippets, setSnippets] = useState<Snippet[]>([]);

  /* ------------------ Snippets Persistence ------------------ */

  useEffect(() => {
    AsyncStorage.getItem('snippets').then((data) => {
      if (data) setSnippets(JSON.parse(data));
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem('snippets', JSON.stringify(snippets));
  }, [snippets]);

  /* ------------------ Actions ------------------ */

  const handleRun = async () => {
    setIsRunning(true);
    setOutput('');
    setError('');

    try {
      const result = await runPythonCode(code);
      setOutput(result.output);
      if (result.error) setError(result.error);
    } catch {
      setError('Execution failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleFormat = async () => {
    const formatted = await formatCode(code, 'python');
    if (formatted) setCode(formatted);
  };

  const handleVoiceCommand = (cmd: VoiceCommand) => {
    if (cmd === 'formatCode') handleFormat();
  };

  /* ------------------ UI ------------------ */

  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      {/* Header */}
      <View className="h-14 flex-row items-center justify-between border-b border-slate-800 bg-slate-900 px-4">
        <View className="flex-row items-center gap-2">
          <Code size={20} color="#6366f1" />
          <Text className="font-bold text-white">AI Python Tutor</Text>
        </View>

        <Pressable
          onPress={() => setIsTeacherMode((v) => !v)}
          className="rounded bg-indigo-600 px-3 py-1">
          <Text className="text-xs text-white">{isTeacherMode ? 'Close Teacher' : 'Teacher'}</Text>
        </Pressable>
      </View>

      {/* Editor */}
      <View className="flex-1 p-3">
        <CodeEditor
          code={code}
          onChange={setCode}
          onRun={handleRun}
          onFormat={handleFormat}
          isTeacherModeActive={isTeacherMode}
          onExplainLine={() => {}}
        />
      </View>

      {/* Output */}
      <View className="h-40 px-3 pb-3">
        <OutputPanel
          output={output}
          error={error}
          isRunning={isRunning}
          onClear={() => {
            setOutput('');
            setError('');
          }}
        />
      </View>

      <VoicePanel
        currentCode={code}
        language="python"
        onExecuteCommand={handleVoiceCommand}
        onCodeUpdate={setCode}
        onCodeExecution={(o, e) => {
          setOutput(o);
          setError(e);
        }}
      />
    </SafeAreaView>
  );
}

/* ------------------ Tab Button ------------------ */

function TabButton({ icon: Icon, label, tab, active, setTab }: any) {
  const isActive = active === tab;

  return (
    <Pressable
      onPress={() => setTab(tab)}
      className={`flex-1 items-center py-2 ${isActive ? 'bg-slate-800' : ''}`}>
      <Icon size={16} color={isActive ? '#6366f1' : '#94a3b8'} />
      <Text className={`text-xs ${isActive ? 'text-indigo-400' : 'text-slate-400'}`}>{label}</Text>
    </Pressable>
  );
}
