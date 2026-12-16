import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";

import { AppModule } from "./app.module";
import { JsonLogger } from "./log";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: new JsonLogger(), bodyParser: false });
  app.useBodyParser("json", { limit: "2mb" });
  app.enableShutdownHooks();
  const origin = (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(",");
  app.enableCors({ origin, credentials: true });
  await app.listen(process.env.PORT ?? 8080);
}

void bootstrap();
