import type { TikTokChatComment, TikTokConnectionState } from './types';

export interface TikTokChatHandlers {
  onComment(comment: TikTokChatComment): void;
  onStatus(status: TikTokConnectionState, detail?: string): void;
}

export interface TikTokChatConnection {
  disconnect(): Promise<void>;
}

/**
 * Provider boundary for read-only TikTok LIVE chat integrations.
 *
 * Implementations must run on the server, must not require the browser to hold
 * TikTok credentials, and must never log raw session cookies or comment text.
 */
export interface TikTokChatAdapter {
  connect(uniqueId: string, handlers: TikTokChatHandlers): Promise<TikTokChatConnection>;
}
