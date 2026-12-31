import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import { ConfiguracionApp } from '../../config/ConfiguracionApp';
import { ConexionMongoDB } from '../../config/ConexionMongoDB';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { arenaRoutes } from './routes/arena.routes';

export function crearApp(): Express {
  const config = ConfiguracionApp.obtenerInstancia();
  const conexionDb = ConexionMongoDB.obtenerInstancia();

  const app = express();

  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'war-bots-arena-m4',
      database: {
        connected: conexionDb.estaConectada(),
        readyState: conexionDb.obtenerEstadoConexion(),
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/arena', arenaRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
