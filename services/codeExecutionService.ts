import { Language } from '../types';
import { runPythonCode } from './pyodideService';

export interface ExecutionResult {
  output: string;
  error?: string;
  type: 'text' | 'html';
}

export const executeCode = async (code: string, language: Language): Promise<ExecutionResult> => {
  const result = await runPythonCode(code);
  return { ...result, type: 'text' };
};
