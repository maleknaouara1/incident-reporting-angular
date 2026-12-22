export interface CopilotMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CopilotSource {
  type: 'incident' | 'article';
  id: string;
  title: string;
}

export interface CopilotReply {
  answer: string;
  // "llm", or "unavailable" when no model is configured
  generatedBy: 'llm' | 'unavailable';
  model: string;
  toolsUsed: string[];
  sources: CopilotSource[];
  injectionWarning: boolean;
}

export interface Draft {
  kind: 'reply' | 'postmortem';
  title: string;
  content: string;
  generatedBy: 'llm' | 'template';
  model: string;
}
