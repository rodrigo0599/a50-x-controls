import WebSocket from "ws";
import { randomUUID } from "node:crypto";
export type Message = {
  msgId?: string;
  path: string;
  verb: string;
  result?: { code: string; what?: string };
  payload?: any;
};
export class AgentSocket {
  private socket: WebSocket;
  private pending = new Map<
    string,
    {
      path: string;
      verb: string;
      finish: (error?: Error, payload?: any) => void;
    }
  >();
  constructor(
    ready: () => void,
    broadcast: (m: Message) => void,
    closed: () => void,
  ) {
    this.socket = new WebSocket("ws://127.0.0.1:9010", "json", {
      origin: "file://",
      maxPayload: 4 * 1024 * 1024,
      handshakeTimeout: 2500,
      followRedirects: false,
    });
    this.socket.on("open", ready);
    this.socket.on("message", (data) => {
      let m: Message;
      try {
        m = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (!m || typeof m.path !== "string") return;
      if (m.verb === "BROADCAST") {
        broadcast(m);
        return;
      }
      const wait = m.msgId && this.pending.get(m.msgId);
      if (wait && m.path === wait.path && m.verb === wait.verb) {
        if (m.result?.code === "SUCCESS") wait.finish(undefined, m.payload);
        else wait.finish(new Error(m.result?.code || "Invalid agent response"));
      }
    });
    this.socket.on("error", () => this.socket.terminate());
    this.socket.on("close", () => {
      for (const task of this.pending.values())
        task.finish(new Error("Agent disconnected"));
      closed();
    });
  }
  subscribe(path: string) {
    if (this.socket.readyState === WebSocket.OPEN)
      this.socket.send(
        JSON.stringify({ msgId: randomUUID(), path, verb: "SUBSCRIBE" }),
      );
  }
  request(
    path: string,
    verb: "GET" | "SET" = "GET",
    payload?: object,
  ): Promise<any> {
    if (this.socket.readyState !== WebSocket.OPEN)
      return Promise.reject(new Error("Agent offline"));
    const msgId = randomUUID();
    return new Promise((resolve, reject) => {
      const finish = (error?: Error, response?: any) => {
        clearTimeout(timer);
        this.pending.delete(msgId);
        if (error) reject(error);
        else resolve(response);
      };
      const timer = setTimeout(
        () => finish(new Error("Agent request timed out")),
        2200,
      );
      this.pending.set(msgId, { path, verb, finish });
      this.socket.send(
        JSON.stringify({ msgId, verb, path, payload }),
        (err) => {
          if (err) finish(err);
        },
      );
    });
  }
  close() {
    this.socket.terminate();
  }
}
