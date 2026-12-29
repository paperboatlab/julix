// An event stream as a test reads it: over the socket it runs on, handed back as a fetch would answer, so a test parses
// the text the server writes. A refused socket's status is its close code; one refused before it opened has none (0).
export async function openStream(url: string, init: { headers?: Record<string, string>; signal?: AbortSignal } = {}) {
  // as a page does, it says where it comes from
  const headers = { origin: new URL(url).origin, ...init.headers };
  // Node's WebSocket takes headers, which a page's doesn't
  const socket = new WebSocket(url.replace(/^http/, "ws"), { headers } as unknown as string[]);
  const bytes = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>>;
  let ended = false;
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start: (c) => {
      controller = c;
    },
    cancel: () => {
      ended = true;
      socket.close();
    },
  });
  init.signal?.addEventListener("abort", () => socket.close(), { once: true });
  const status = await new Promise<number>((answered) => {
    socket.onmessage = (e) => {
      answered(200);
      if (!ended) controller.enqueue(bytes.encode(String(e.data)));
    };
    socket.onclose = (e) => {
      answered(e.code >= 4000 ? e.code - 4000 : 0);
      if (!ended) controller.close();
      ended = true;
    };
  });
  return { status, body };
}
