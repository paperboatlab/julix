// A shared hub's address in front of a share (server/shared.ts), as Paperboat's gateway serves it: /h/one/julix/ is
// passed on, and /h/one/auth/workspace names the hub. takeOut() is the host taking the person out of it.
import "./ownFolders.ts";
import http from "node:http";
import net from "node:net";

export async function hubFront(port: number, ip = "127.0.0.1") {
  let out = false;
  const open = new Set<{ destroy(): void }>();
  const at = (url: string) => url.replace(/^\/h\/one\/julix(?=\/)/, "");
  const headers = (h: http.IncomingHttpHeaders) => ({
    ...h,
    host: `127.0.0.1:${port}`,
    ...(h.origin && { origin: `http://127.0.0.1:${port}` }),
  });
  const server = http.createServer((req, res) => {
    const json = (status: number, body: object) =>
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (out) return void json(401, { gone: { by: "Ada" } });
    if (req.url === "/h/one/auth/workspace")
      return void json(200, { id: "one", name: "Furuta Lab", apps: [], scripts: ["swing.jl"], people: [] });
    if (!req.url?.startsWith("/h/one/julix/")) return void res.writeHead(404).end();
    open.add(res);
    res.on("close", () => open.delete(res));
    const on = http.request(
      { host: "127.0.0.1", port, path: at(req.url), method: req.method, headers: headers(req.headers) },
      (r) => r.pipe(res.writeHead(r.statusCode!, r.headers)),
    );
    on.on("error", () => res.destroy());
    req.pipe(on);
  });
  server.on("upgrade", (req, socket) => {
    if (out) return void socket.destroy();
    open.add(socket);
    const on = net.connect(port, "127.0.0.1", () => {
      const lines = Object.entries(headers(req.headers)).map(([k, v]) => `${k}: ${v}`);
      on.write(`GET ${at(req.url!)} HTTP/1.1\r\n${lines.join("\r\n")}\r\n\r\n`);
      on.pipe(socket).pipe(on);
    });
    for (const s of [on, socket])
      s.on("error", () => {
        on.destroy();
        socket.destroy();
      });
  });
  await new Promise<void>((up) => server.listen(0, ip, up));
  return {
    url: `http://${ip}:${(server.address() as net.AddressInfo).port}/h/one/julix/`,
    takeOut() {
      out = true;
      for (const c of open) c.destroy();
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
