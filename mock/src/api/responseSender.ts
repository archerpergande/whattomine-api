import type { Response } from 'express';
import type { StubResponse } from '@whattomine/stubs';

export class ResponseSender {
  private readonly pending = new Map<Response, NodeJS.Timeout>();

  cancelPending() {
    for (const [res, timer] of this.pending) {
      clearTimeout(timer);
      res.destroy();
    }
    this.pending.clear();
  }

  /** A finished write consumes a stub use. A premature close does not. */
  sendAndWait(res: Response, behavior: StubResponse): Promise<boolean> {
    if (res.destroyed || res.writableEnded) return Promise.resolve(false);
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        res.off('finish', finish);
        res.off('close', close);
        res.off('error', fail);
        this.cancelTimer(res);
      };
      const finish = () => { cleanup(); resolve(true); };
      const close = () => { cleanup(); resolve(res.writableFinished); };
      const fail = (error: unknown) => { cleanup(); reject(error); };

      res.once('finish', finish);
      res.once('close', close);
      res.once('error', fail);
      const write = () => {
        if (res.destroyed) return close();
        try {
          this.writeResponse(res, behavior);
        } catch (error) {
          fail(error);
        }
      };
      if (behavior.delayMs) this.pending.set(res, setTimeout(write, behavior.delayMs));
      else write();
    });
  }

  private cancelTimer(res: Response) {
    clearTimeout(this.pending.get(res));
    this.pending.delete(res);
  }

  private writeResponse(res: Response, behavior: StubResponse) {
    const { status, headers, body } = behavior.response;
    res.status(status).set(headers || {});
    if (body === undefined) return res.end();
    const type = res.get('Content-Type');
    if (type) res.type(type);
    res.end(behavior.raw || (type && !type.toLowerCase().includes('json'))
      ? String(body) : JSON.stringify(body));
  }
}
