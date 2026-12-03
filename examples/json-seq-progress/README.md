# application/json-seq Progress Example

A minimal example showing how to stream long-running API progress updates over a single `fetch()` request using RFC 7464 (`application/json-seq`) and `@simple-api-stream/json` — no WebSockets or polling required.

- **Server (`server.ts` + `vite.config.ts`)**: Streams `application/json-seq` records using `ObjectToEventTransformStream` and `EventToTextTransformStream`, with `AbortController` disconnect handling and `X-Accel-Buffering: no`.
- **Client (`index.html` + `client.ts`)**: Uses `parseResponse<JobEvent>(response)` to auto-detect `Content-Type: application/json-seq` and update the `<progress>` bar and log incrementally (with cancellation support).

## Running locally

```bash
cd examples/json-seq-progress
npm install
npm run dev
```

Open the URL printed by Vite (typically http://localhost:5173) and click the start button.

## Try it online

[Open in StackBlitz](https://stackblitz.com/github/simple-api-stream/simple-api-stream/tree/main/examples/json-seq-progress)
