import { MapSchema, Schema, type } from "@colyseus/schema";

export class PlayerSchema extends Schema {
  @type("string") id = "";
  @type("string") name = "";
  @type("string") color = "#FF4D6D";
  @type("number") x = 0;
  @type("number") y = 2;
  @type("number") z = 0;
  @type("number") vx = 0;
  @type("number") vy = 0;
  @type("number") vz = 0;
  @type("number") yaw = 0;
  @type("string") state = "idle";
  @type("boolean") grounded = false;
  @type("number") lastProcessedInputSeq = 0;
}

export class BrawlerRoomState extends Schema {
  @type("string") arenaId = "test_arena";
  @type("number") serverTick = 0;
  @type({ map: PlayerSchema }) players = new MapSchema<PlayerSchema>();
}
