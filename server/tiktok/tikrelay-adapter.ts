import type { TikTokAdapter, TikTokChatMessage as ProviderChatMessage } from './adapter';
import { TikRelayChatAdapter as TikRelayHostedClient } from './tikrelay-client';
import type {
  TikTokChatMessage as HostedChatMessage,
  TikTokChatStatus,
} from './tikrelay-types';

export interface TikRelayAdapterOptions {
  apiKey: string;
  username: string;
}

export interface TikRelayClientPort {
  connect(username: string): Promise<void>;
  disconnect(): Promise<void>;
  getStatus(): TikTokChatStatus;
  onMessage(listener: (message: HostedChatMessage) => void): () => void;
  onStatus(listener: (status: TikTokChatStatus) => void): () => void;
}

type ClientFactory = (apiKey: string) => TikRelayClientPort;

/** Bridges TikRelay's hosted API to Encycla's provider-neutral adapter. */
export class TikRelayAdapter implements TikTokAdapter {
  private readonly clientFactory: ClientFactory;
  private client: TikRelayClientPort | null = null;
  private removeMessageListener: (() => void) | null = null;
  private removeStatusListener: (() => void) | null = null;
  private chatHandler: (message: ProviderChatMessage) => void = () => {};
  private disconnectHandler: (reason: string) => void = () => {};
  private errorHandler: (kind: string) => void = () => {};
  private connected = false;
  private stopped = true;
  private disconnectNotified = false;

  constructor(
    private readonly options: TikRelayAdapterOptions,
    clientFactory: ClientFactory = (apiKey) => new TikRelayHostedClient({ apiKey }),
  ) {
    if (!options.apiKey.trim()) throw new Error('TIKRELAY_API_KEY is required.');
    this.clientFactory = clientFactory;
  }

  onChat(handler: (message: ProviderChatMessage) => void): void {
    this.chatHandler = handler;
  }

  onDisconnect(handler: (reason: string) => void): void {
    this.disconnectHandler = handler;
  }

  onError(handler: (kind: string) => void): void {
    this.errorHandler = handler;
  }

  async connect(): Promise<void> {
    this.stopped = false;
    this.disconnectNotified = false;
    const client = this.clientFactory(this.options.apiKey);
    this.client = client;

    this.removeMessageListener = client.onMessage((message) => {
      if (this.stopped || client.getStatus().sampleData) return;
      this.chatHandler({
        uniqueId: message.uniqueId,
        nickname: message.displayName,
        comment: message.comment,
        id: message.eventId,
      });
    });

    this.removeStatusListener = client.onStatus((status) => {
      if (this.stopped) return;
      if (status.sampleData) {
        this.notifyDisconnect(
          'creator_not_live: TikRelay test key returned sample data; a live API key is required.',
        );
        return;
      }
      if (status.state === 'connected') {
        this.connected = true;
        return;
      }
      if (status.state === 'error') {
        this.errorHandler(status.errorCode ?? 'TIKRELAY_CONNECTION_ERROR');
      }
      if (this.connected && status.state !== 'disconnected') {
        this.connected = false;
        this.notifyDisconnect(status.errorCode ?? 'TikRelay connection lost.');
      }
    });

    await client.connect(this.options.username);
    const status = client.getStatus();
    if (status.sampleData) {
      this.notifyDisconnect(
        'creator_not_live: TikRelay test key returned sample data; a live API key is required.',
      );
      throw new Error('creator_not_live: TikRelay sample data is not accepted as live chat.');
    }
    if (status.state !== 'connected') {
      throw new Error(status.errorCode ?? 'TikRelay did not establish a live chat connection.');
    }
    this.connected = true;
  }

  disconnect(): void {
    this.stopped = true;
    this.connected = false;
    this.removeMessageListener?.();
    this.removeStatusListener?.();
    this.removeMessageListener = null;
    this.removeStatusListener = null;
    const client = this.client;
    this.client = null;
    if (client) void client.disconnect();
  }

  private notifyDisconnect(reason: string): void {
    if (this.stopped || this.disconnectNotified) return;
    this.disconnectNotified = true;
    this.connected = false;
    this.disconnectHandler(reason);
  }
}
