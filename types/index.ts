export type Language =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'html'
  | 'css'
  | 'java'
  | 'cpp'
  | 'c'
  | 'rust'
  | 'go'
  | 'sql'
  | 'json';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isStreaming?: boolean;
  // For interactive elements like Quizzes
  quizData?: {
    question: string;
    options: string[];
    correctAnswer: number; // index
    explanation: string;
    answered?: boolean;
    selectedOption?: number;
  };
}

export interface CodeContext {
  code: string;
  language: Language;
}

export enum LiveConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface LiveAudioVolume {
  input: number;
  output: number;
}

export interface Journey {
  id: string;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  language: Language;
  initialCode: string;
  validationCode?: string; // Unit tests to verify the solution
  solution?: string; // The reference solution
  hints?: string[]; // Step-by-step hints

  // New fields for Lesson Paths
  type?: 'challenge' | 'quiz' | 'concept';
  quizData?: {
    question: string;
    options: string[];
    correctAnswer: number;
    explanation: string;
  };
  conceptContent?: string; // Markdown content for the concept

  // Source metadata for web-scraped journeys
  source?: {
    title: string;
    url: string;
  };
}

export interface JourneyModule {
  id: string;
  title: string;
  items: Journey[];
}

export interface LessonPath {
  id: string;
  topic: string;
  modules: JourneyModule[];
}

export interface TeacherAnalysis {
  summary: string;
  concepts: string[];
  steps: { title: string; explanation: string }[];
  complexity: string;
}

export interface Snippet {
  id: string;
  title: string;
  code: string;
  language: Language;
  createdAt: number;
}

export type VoiceCommand = 'formatCode' | 'generateUnitTests' | 'debug' | 'review' | 'analyzeWeb';
