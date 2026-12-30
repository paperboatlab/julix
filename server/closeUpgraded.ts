import type http from "node:http";
import type { Duplex } from "node:stream";

/** An upgraded socket (an event stream's) is none of the connections `server.closeAllConnections()` closes, yet
 *  `close()` waits for it: from now on it closes them too. */
export function closeUpgraded(server: http.Server) {
  const upgraded = new Set<Duplex>();
  server.on("upgrade", (_, socket: Duplex) => {
    upgraded.add(socket);
    socket.once("close", () => upgraded.delete(socket));
  });
  const closeAll = server.closeAllConnections.bind(server);
  server.closeAllConnections = () => {
    closeAll();
    for (const socket of upgraded) socket.destroy();
  };
}
