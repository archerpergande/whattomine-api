import type { HttpRequest } from '@whattomine/domain';
import { OpenAPIRequest, type OpenAPISpec, type OpenAPIResponseValidator } from '@whattomine/openapi';
import { StubRegistry, type Stub } from '@whattomine/stubs';
import { HttpError } from '../httpError';

interface StubLifetime {
  remaining?: number;
  pending: number;
}

export class StubLease {
  private settled = false;

  constructor(readonly stub: Stub, private readonly settle: (delivered: boolean) => void) {}

  commit(): void {
    this.finish(true);
  }

  release(): void {
    this.finish(false);
  }

  isSettled(): boolean {
    return this.settled;
  }

  private finish(delivered: boolean): void {
    if (this.settled) return;
    this.settled = true;
    this.settle(delivered);
  }
}

export class StubService {
  private readonly lifetimes = new Map<string, StubLifetime>();

  constructor(
    private readonly spec: OpenAPISpec,
    private readonly validator: OpenAPIResponseValidator | undefined,
    private readonly registry: StubRegistry = new StubRegistry(),
  ) {}

  register(stub: Stub, count?: number): string {
    if (count !== undefined && (!Number.isSafeInteger(count) || count < 1))
      throw new RangeError('count must be a positive integer');
    if (this.validator) {
      if (!this.spec.hasOperation(stub.method, stub.path)) {
        throw new HttpError(400, 'Unknown route', this.spec.operations);
      }
      const operation = this.spec.getOperation(stub.method, stub.path);
      const request = new OpenAPIRequest({ method: stub.method, path: stub.path }, operation, {});
      const report = this.validator.validateResponse(request, stub.respond.response);
      if (!report.ok) throw new HttpError(400, report.reason);
    } else if (!stub.method.trim() || !stub.path.startsWith('/') || /^\/_mock(?:\/|$)/i.test(stub.path)) {
      throw new HttpError(400, 'Expected a method and a path outside /_mock');
    }
    const id = this.registry.register(stub);
    this.lifetimes.set(id, { remaining: count, pending: 0 });
    return id;
  }

  find(request: HttpRequest): string[] {
    return this.registry.find(request).filter(id => {
      const lifetime = this.lifetimes.get(id);
      return lifetime !== undefined && (lifetime.remaining === undefined || lifetime.pending < lifetime.remaining);
    });
  }

  findBest(request: HttpRequest): string | undefined {
    return this.find(request)[0];
  }

  get(id: string): Stub | undefined {
    return this.registry.get(id);
  }

  list(): string[] {
    return this.registry.ids();
  }

  acquire(id: string): StubLease | undefined {
    const lifetime = this.lifetimes.get(id);
    const stub = this.registry.get(id);
    if (!lifetime || !stub || (lifetime.remaining !== undefined && lifetime.pending >= lifetime.remaining)) return;
    lifetime.pending++;
    return new StubLease(stub, delivered => {
      if (this.lifetimes.get(id) !== lifetime) return;
      lifetime.pending--;
      if (delivered && lifetime.remaining !== undefined && --lifetime.remaining === 0) this.remove(id);
    });
  }

  remove(id: string): Stub | undefined {
    this.lifetimes.delete(id);
    return this.registry.remove(id);
  }

  clear(): void {
    this.lifetimes.clear();
    this.registry.clear();
  }
}
