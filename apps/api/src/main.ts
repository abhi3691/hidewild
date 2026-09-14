import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
const app = await NestFactory.create(AppModule, {
  bodyParser: false,
  logger: ["error", "warn"],
});
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT) || 3011, "0.0.0.0");
console.log("Hidewild NestJS API ready");
