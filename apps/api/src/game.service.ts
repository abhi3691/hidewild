import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Request, Response } from "express";
import { createGameEngine } from "./game-engine.js";
@Injectable()
export class GameService implements OnModuleDestroy {
  private readonly engine = createGameEngine();
  handle(req: Request, res: Response) {
    return this.engine.handle(req, res);
  }
  onModuleDestroy() {
    this.engine.close();
  }
}
