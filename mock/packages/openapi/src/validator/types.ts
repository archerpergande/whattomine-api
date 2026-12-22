export type OpenAPIValidationReport =
  | { ok: true; reason: null }
  | { ok: false; reason: string };

export type OpenAPIExchangeReport = OpenAPIValidationReport & {
  request: OpenAPIValidationReport;
  response: OpenAPIValidationReport;
};
