/** HTTP field values preserve repeated headers and query parameters. */
export type HttpFields = Readonly<Record<string, string | readonly string[]>>;
export type PathParams = Readonly<Record<string, string>>;

/** Omit the body for an absent payload; null is an explicit JSON value. */
export type HttpBody = unknown;

export interface HttpRequest {
  method: string;
  path: string;
  query?: HttpFields;
  headers?: HttpFields;
  /** Unparsed wire text, interpreted according to Content-Type. */
  body?: unknown;
}

export interface HttpResponse {
  status: number;
  headers?: HttpFields;
  body?: HttpBody;
}

export interface HttpExchange {
  request: HttpRequest;
  response: HttpResponse;
}
