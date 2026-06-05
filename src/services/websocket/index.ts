import { io, Socket } from 'socket.io-client';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3001';
const TOKEN_KEY = 'auth_token';

export type DashboardDataEvent = {
  type: 'dashboard:stats' | 'dashboard:enrollment' | 'dashboard:aes' | 'dashboard:budget';
  data: any;
  timestamp: string;
};

export type SubjectEvent = {
  type: 'subject:created' | 'subject:updated' | 'subject:status_changed';
  data: any;
  timestamp: string;
};

export type AdverseEventEvent = {
  type: 'ae:created' | 'ae:updated' | 'ae:serious';
  data: any;
  timestamp: string;
};

export type DrugEvent = {
  type: 'drug:low_stock' | 'drug:dispensed' | 'drug:restock';
  data: any;
  timestamp: string;
};

export type WebSocketEvent = DashboardDataEvent | SubjectEvent | AdverseEventEvent | DrugEvent;

type EventCallback = (event: WebSocketEvent) => void;

class WebSocketClient {
  private static instance: WebSocketClient;
  private socket: Socket | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private eventListeners: Map<string, Set<EventCallback>> = new Map();
  private globalListeners: Set<EventCallback> = new Set();

  private constructor() {}

  public static getInstance(): WebSocketClient {
    if (!WebSocketClient.instance) {
      WebSocketClient.instance = new WebSocketClient();
    }
    return WebSocketClient.instance;
  }

  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  }

  public connect(): void {
    if (this.socket && this.isConnected) {
      return;
    }

    const token = this.getToken();

    this.socket = io(WS_URL, {
      auth: {
        token,
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: this.reconnectDelay,
      reconnectionDelayMax: 30000,
      reconnectionAttempts: this.maxReconnectAttempts,
      timeout: 20000,
    });

    this.socket.on('connect', () => {
      this.isConnected = true;
      this.reconnectAttempts = 0;
      console.log('[WebSocket] Connected successfully');
      this.emitToGlobal({
        type: 'system:connected',
        data: null,
        timestamp: new Date().toISOString(),
      } as any);
    });

    this.socket.on('disconnect', (reason) => {
      this.isConnected = false;
      console.log('[WebSocket] Disconnected:', reason);
      this.emitToGlobal({
        type: 'system:disconnected',
        data: { reason },
        timestamp: new Date().toISOString(),
      } as any);
    });

    this.socket.on('connect_error', (error) => {
      console.error('[WebSocket] Connection error:', error);
      this.reconnectAttempts++;
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('[WebSocket] Max reconnection attempts reached');
        this.emitToGlobal({
          type: 'system:error',
          data: { error: 'Max reconnection attempts reached' },
          timestamp: new Date().toISOString(),
        } as any);
      }
    });

    this.socket.on('event', (event: WebSocketEvent) => {
      this.handleEvent(event);
    });

    this.socket.on('dashboard:update', (data: any) => {
      this.handleEvent({
        type: 'dashboard:stats',
        data,
        timestamp: new Date().toISOString(),
      });
    });

    this.socket.on('subject:update', (data: any) => {
      this.handleEvent({
        type: 'subject:updated',
        data,
        timestamp: new Date().toISOString(),
      });
    });

    this.socket.on('ae:new', (data: any) => {
      this.handleEvent({
        type: 'ae:created',
        data,
        timestamp: new Date().toISOString(),
      });
    });

    this.socket.on('drug:alert', (data: any) => {
      this.handleEvent({
        type: 'drug:low_stock',
        data,
        timestamp: new Date().toISOString(),
      });
    });
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  public reconnect(): void {
    this.disconnect();
    this.reconnectAttempts = 0;
    this.connect();
  }

  private handleEvent(event: WebSocketEvent): void {
    const listeners = this.eventListeners.get(event.type);
    if (listeners) {
      listeners.forEach((callback) => {
        try {
          callback(event);
        } catch (error) {
          console.error(`[WebSocket] Error in event listener for ${event.type}:`, error);
        }
      });
    }

    this.globalListeners.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        console.error('[WebSocket] Error in global listener:', error);
      }
    });
  }

  private emitToGlobal(event: WebSocketEvent): void {
    this.globalListeners.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        console.error('[WebSocket] Error in global listener:', error);
      }
    });
  }

  public on(eventType: string, callback: EventCallback): () => void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType)!.add(callback);

    return () => {
      this.off(eventType, callback);
    };
  }

  public off(eventType: string, callback: EventCallback): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.delete(callback);
      if (listeners.size === 0) {
        this.eventListeners.delete(eventType);
      }
    }
  }

  public onAny(callback: EventCallback): () => void {
    this.globalListeners.add(callback);

    return () => {
      this.offAny(callback);
    };
  }

  public offAny(callback: EventCallback): void {
    this.globalListeners.delete(callback);
  }

  public emit(event: string, data?: any): void {
    if (this.socket && this.isConnected) {
      this.socket.emit(event, data);
    } else {
      console.warn('[WebSocket] Cannot emit event: not connected');
    }
  }

  public joinRoom(room: string): void {
    this.emit('join', { room });
  }

  public leaveRoom(room: string): void {
    this.emit('leave', { room });
  }

  public subscribeToDashboard(projectId?: string): void {
    this.emit('subscribe:dashboard', { projectId });
  }

  public unsubscribeFromDashboard(projectId?: string): void {
    this.emit('unsubscribe:dashboard', { projectId });
  }

  public subscribeToProject(projectId: string): void {
    this.emit('subscribe:project', { projectId });
  }

  public unsubscribeFromProject(projectId: string): void {
    this.emit('unsubscribe:project', { projectId });
  }

  public subscribeToSubject(subjectId: string): void {
    this.emit('subscribe:subject', { subjectId });
  }

  public unsubscribeFromSubject(subjectId: string): void {
    this.emit('unsubscribe:subject', { subjectId });
  }

  public getConnectionStatus(): boolean {
    return this.isConnected;
  }

  public getSocket(): Socket | null {
    return this.socket;
  }
}

export const webSocketClient = WebSocketClient.getInstance();
export default webSocketClient;
