import { All, Controller, Inject, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { GameService } from "./game.service.js";
@Controller("api")
export class GameController {
  constructor(@Inject(GameService) private readonly game: GameService) {}
  @All([
    "health",
    "join",
    "resume",
    "leave",
    "events",
    "input",
    "tag",
    "start",
    "ready",
    "chat",
    "chat-audio",
    "rooms",
    "leaderboard",
  ])
  handle(@Req() req: Request, @Res() res: Response) {
    return this.game.handle(req, res);
  }
}
