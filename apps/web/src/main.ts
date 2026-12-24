import "./styles/main.css";
import { GameClient } from "./game/GameClient.js";

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ??
  (import.meta.env.DEV
    ? window.location.origin
    : `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:2567`);

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const titleOverlay = document.getElementById("title-overlay") as HTMLDivElement;
const nameInput = document.getElementById("player-name-input") as HTMLInputElement;
const playBtn = document.getElementById("play-btn") as HTMLButtonElement;
const connectError = document.getElementById("connect-error") as HTMLParagraphElement;
const connectionBadge = document.getElementById("connection-badge") as HTMLDivElement;
const connectionText = document.getElementById("connection-text") as HTMLSpanElement;
const playerCountBadge = document.getElementById("player-count-badge") as HTMLDivElement;
const stateBadge = document.getElementById("state-badge") as HTMLDivElement;

const gameClient = new GameClient(
  canvas,
  (status, text) => {
    connectionBadge.classList.remove("connected", "error");
    if (status === "connected") connectionBadge.classList.add("connected");
    if (status === "error") connectionBadge.classList.add("error");
    connectionText.textContent = text;
  },
  (playerCount, stateText) => {
    playerCountBadge.textContent = `Players: ${playerCount} / 8`;
    stateBadge.textContent = `State: ${stateText}`;
  }
);

async function startPlay(): Promise<void> {
  playBtn.disabled = true;
  connectError.textContent = "";
  const playerName = nameInput.value.trim() || "Friend";
  try {
    await gameClient.connect(SERVER_URL, playerName);
    titleOverlay.classList.add("hidden");
  } catch (err) {
    connectError.textContent =
      err instanceof Error ? `Could not connect: ${err.message}` : "Connection failed";
    playBtn.disabled = false;
  }
}

playBtn.addEventListener("click", () => {
  void startPlay();
});

nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    void startPlay();
  }
});
