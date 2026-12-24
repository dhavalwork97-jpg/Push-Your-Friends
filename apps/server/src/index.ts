import http from "node:http";
import express from "express";
import cors from "cors";
import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { initPhysics } from "@pyf/game-engine";
import { BrawlerRoom } from "./rooms/BrawlerRoom.js";

const PORT = Number(process.env.PORT ?? 2567);

async function bootstrap(): Promise<void> {
  await initPhysics();

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ ok: true, game: "push-your-friends" });
  });

  const httpServer = http.createServer(app);
  const gameServer = new Server({
    transport: new WebSocketTransport({
      server: httpServer,
    }),
  });

  gameServer.define("brawler", BrawlerRoom);

  await gameServer.listen(PORT);
  console.log(`[PYF Server] Listening on http://localhost:${PORT} (ws://localhost:${PORT})`);
}

bootstrap().catch((err) => {
  console.error("[PYF Server] Failed to start:", err);
  process.exit(1);
});
