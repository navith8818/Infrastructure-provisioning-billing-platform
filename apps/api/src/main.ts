import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS before listening
  app.enableCors({
    origin: 'http://localhost:3000', // Allow your frontend
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true, // Allow cookies/headers
  });

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
