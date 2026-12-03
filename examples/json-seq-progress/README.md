# application/json-seq Progress Example

WebSocket やポーリングを使わず、`fetch()` 1 リクエスト + RFC 7464 (`application/json-seq`) で長時間処理の進捗をリアルタイム通知する最小サンプルです。

- **サーバー (`server.ts` + `vite.config.ts`)**: `@simple-api-stream/json`（`ObjectToEventTransformStream` → `EventToTextTransformStream`）で `application/json-seq` をストリーミング送信。クライアント切断時の `AbortController` 中断、`X-Accel-Buffering: no` も実装。
- **フロントエンド (`index.html` + `client.ts`)**: `@simple-api-stream/json` の `parseResponse<JobEvent>(response)` で `Content-Type: application/json-seq` を自動判定し、`<progress>` バーとログを逐次更新（キャンセルボタン対応）。

## 動かし方

```bash
cd examples/json-seq-progress
npm install
npm run dev
```

ブラウザで表示された URL（通常は http://localhost:5173）を開いて「ジョブを実行」をクリックしてください。

## オンラインで試す

[StackBlitz で開く](https://stackblitz.com/github/simple-api-stream/simple-api-stream/tree/main/examples/json-seq-progress)
