import type { Response } from 'express';

class OrgEventHub {
  private readonly channels = new Map<string, Set<Response>>();

  public subscribe(orgId: string, res: Response): () => void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    res.write(`event: connected\ndata: ${JSON.stringify({ orgId, ts: Date.now() })}\n\n`);

    if (!this.channels.has(orgId)) {
      this.channels.set(orgId, new Set());
    }
    this.channels.get(orgId)!.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    return () => {
      clearInterval(heartbeat);
      const set = this.channels.get(orgId);
      if (set) {
        set.delete(res);
        if (set.size === 0) this.channels.delete(orgId);
      }
    };
  }

  public emit(orgId: string, eventName: string, payload: unknown): void {
    const listeners = this.channels.get(orgId);
    if (!listeners || listeners.size === 0) return;

    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of listeners) {
      try {
        res.write(frame);
      } catch {
        listeners.delete(res);
      }
    }
  }
}

export const orgHub = new OrgEventHub();
