import { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type } from '@google/genai';
import { createPcmBlob, base64ToUint8Array, decodeAudioData } from '../services/audioUtils';
import { executeCode } from '@/services/codeExecutionService';
import { LiveConnectionState, VoiceCommand, Language } from '@/types';

const API_KEY = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey: API_KEY });

// Tool Definitions
const tools: { functionDeclarations: FunctionDeclaration[] }[] = [{
  functionDeclarations: [
    {
      name: 'formatCode',
      description: 'Formats the current code using standard style guides. Use this when the user asks to "format code" or "clean up code".',
    },
    {
      name: 'generateUnitTests',
      description: 'Generates unit tests for the current code. Use this when the user asks to "write tests", "generate tests", or "test this code".',
    },
    {
      name: 'reviewCode',
      description: 'Reviews the current code for clarity, performance, and correctness. Use this when the user asks to "review code", "grade my code", "check quality", or "give feedback".',
    },
    {
      name: 'writeCode',
      description: 'Overwrites the code in the editor. Use this to demonstrate concepts, write examples, or teach step-by-step. E.g. if teaching Fibonacci, write the function in the editor so the user can see it.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          code: {
            type: Type.STRING,
            description: 'The full code snippet to write into the editor.',
          },
        },
        required: ['code'],
      },
    },
    {
      name: 'runCode',
      description: 'Executes the code currently in the editor. Use this AFTER writing code to demonstrate the output to the user. Returns the stdout or error.',
    }
  ]
}];

export const useLiveApi = (
  currentCode: string, 
  language: Language = 'python',
  onCommand?: (command: VoiceCommand) => void,
  onCodeUpdate?: (newCode: string) => void,
  onCodeExecution?: (output: string, error: string, type: 'text' | 'html') => void
) => {
  const [connectionState, setConnectionState] = useState<LiveConnectionState>(LiveConnectionState.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolume] = useState({ input: 0, output: 0 });
  const [isProcessing, setIsProcessing] = useState(false);

  // Refs for audio handling to avoid re-renders
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<Promise<any> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);

  // Keep a ref to the latest code to handle race conditions between writeCode and runCode
  const latestCodeRef = useRef(currentCode);

  useEffect(() => {
    latestCodeRef.current = currentCode;
  }, [currentCode]);

  const calculateVolume = (data: Float32Array) => {
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
    }
    return Math.sqrt(sum / data.length);
  };

  const connect = useCallback(async () => {
    if (connectionState === LiveConnectionState.CONNECTED || connectionState === LiveConnectionState.CONNECTING) return;

    setConnectionState(LiveConnectionState.CONNECTING);
    setError(null);
    setIsProcessing(false);

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioContextClass({ sampleRate: 16000 });
      const outputCtx = new AudioContextClass({ sampleRate: 24000 });
      
      inputContextRef.current = inputCtx;
      audioContextRef.current = outputCtx;
      nextStartTimeRef.current = 0;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } },
          },
          tools: tools,
          systemInstruction: `You are an interactive Coding Teacher named "Professor Gemini".
          The user is a student looking at a code editor.
          The current language is: ${language}.
          
          YOUR TEACHING STYLE:
          1. Be proactive. If the user asks "Teach me X", don't just describe it. DEMONSTRATE it by writing code.
          2. Use "writeCode" to update the editor.
          3. CRITICAL: After writing code, use "runCode" immediately to execute it and show the user the result.
          4. Read the output returned by "runCode" and explain it to the user.
          5. When teaching an algorithm (like Fibonacci), start simple, explain as you type, RUN IT, and discuss the output.
          
          Initial Code Context:
          ${currentCode}
          `,
        },
        callbacks: {
          onopen: () => {
            console.log('Live API Connected');
            setConnectionState(LiveConnectionState.CONNECTED);
            
            const source = inputCtx.createMediaStreamSource(stream);
            sourceNodeRef.current = source;
            
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const vol = calculateVolume(inputData);
              setVolume(prev => ({ ...prev, input: vol }));
              
              if (vol > 0.05) setIsProcessing(true); 

              const pcmBlob = createPcmBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.toolCall) {
              const functionResponses = [];
              for (const fc of message.toolCall.functionCalls) {
                let result: any = { result: "ok" };
                
                if (fc.name === 'formatCode') {
                  if (onCommand) onCommand('formatCode');
                  result = { result: "Code formatted successfully." };
                } else if (fc.name === 'generateUnitTests') {
                  if (onCommand) onCommand('generateUnitTests');
                  result = { result: "Generating tests in the chat panel." };
                } else if (fc.name === 'reviewCode') {
                   if (onCommand) onCommand('review');
                   result = { result: "Starting code review." };
                } else if (fc.name === 'writeCode') {
                   const newCode = (fc.args as any).code;
                   if (newCode) {
                     latestCodeRef.current = newCode; // Update ref immediately for subsequent runCode
                     if (onCodeUpdate) onCodeUpdate(newCode);
                     result = { result: "Editor updated. Now you can run it." };
                   }
                } else if (fc.name === 'runCode') {
                   // Execute the code in latestCodeRef
                   try {
                     const execResult = await executeCode(latestCodeRef.current, language);
                     
                     // Update UI
                     if (onCodeExecution) {
                       onCodeExecution(execResult.output, execResult.error || '', execResult.type);
                     }
                     
                     // Return output to Gemini so it can speak it
                     result = { 
                       output: execResult.output,
                       error: execResult.error,
                       status: execResult.error ? "Runtime Error" : "Success"
                     };
                   } catch (e: any) {
                     result = { error: e.message };
                   }
                }
                
                functionResponses.push({ id: fc.id, name: fc.name, response: result });
              }
              sessionPromise.then(session => session.sendToolResponse({ functionResponses }));
            }

            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputCtx) {
              setIsProcessing(false);
              const pcmData = base64ToUint8Array(base64Audio);
              setVolume(prev => ({ ...prev, output: 0.5 })); 
              setTimeout(() => setVolume(prev => ({ ...prev, output: 0 })), 100);

              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              try {
                const audioBuffer = await decodeAudioData(pcmData, outputCtx, 24000, 1);
                const source = outputCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputCtx.destination);
                source.addEventListener('ended', () => sourcesRef.current.delete(source));
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
              } catch (e) {
                console.error("Audio decode error", e);
              }
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => { try { s.stop(); } catch(e){} });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsProcessing(false);
            }
            if (message.serverContent?.turnComplete) {
               setIsProcessing(false);
            }
          },
          onclose: () => {
             setConnectionState(LiveConnectionState.DISCONNECTED);
             setIsProcessing(false);
          },
          onerror: (e) => {
            setError("Connection error.");
            setConnectionState(LiveConnectionState.ERROR);
            setIsProcessing(false);
          }
        }
      });
      sessionRef.current = sessionPromise;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setConnectionState(LiveConnectionState.ERROR);
      setIsProcessing(false);
    }
  }, [currentCode, language, connectionState, onCommand, onCodeUpdate, onCodeExecution]);

  const disconnect = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.then(session => session.close());
      sessionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (inputContextRef.current) {
      inputContextRef.current.close();
      inputContextRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    sourcesRef.current.clear();
    setConnectionState(LiveConnectionState.DISCONNECTED);
    setVolume({ input: 0, output: 0 });
    setIsProcessing(false);
  }, []);

  useEffect(() => {
    return () => { disconnect(); };
  }, [disconnect]);

  return { connect, disconnect, connectionState, error, volume, isProcessing };
};
