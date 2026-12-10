import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

export function createKnowledgeForumMiddleware(options?: { dataDir?: string }): (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) => void;

export function knowledgeForum(): Plugin;
