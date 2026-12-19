export type TikTokChatConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface TikTokChatMessage {
  eventId: string;
  userId: string;
  uniqueId: string;
  displayName: string;
  comment: string;
  receivedAt: number;
}

export interface TikTokChatStatus {
  state: TikTokChatConnectionState;
  username: string | null;
  roomId: string | null;
  errorCode: string | null;
  lastConnectedAt: number | null;
  sampleData: boolean;
}

/**
 * Provider-neutral boundary between the game server and a TikTok LIVE chat
 * implementation. Implementations must be server-only and read-only.
 */
export interface TikTokChatAdapter {
  connect(username: string): Promise<void>;
  disconnect(): Promise<void>;
  getStatus(): TikTokChatStatus;
  onMessage(listener: (message: TikTokChatMessage) => void): () => void;
  onStatus(listener: (status: TikTokChatStatus) => void): () => void;
}
