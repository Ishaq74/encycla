export type TikTokConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

/**
 * Provider-neutral comment shape.
 *
 * `userId` must be a stable provider identifier, not the mutable display name.
 * `eventId` should be supplied whenever the provider exposes a unique message id.
 * `receivedAt` is the server-side receipt time in Unix milliseconds.
 */
export interface TikTokChatComment {
  eventId: string | null;
  userId: string;
  displayName: string;
  text: string;
  receivedAt: number;
}
