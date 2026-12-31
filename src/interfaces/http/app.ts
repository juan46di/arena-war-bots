import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import type { CombateService } from '../../application/services/CombateService';
import type { SimulacionService } from '../../application/services/SimulacionService';
import { ConfiguracionApp } from '../../config/ConfiguracionApp';
import { ConexionMongoDB } from '../../config/ConexionMongoDB';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { crearArenaRoutes } from './routes/arena.routes';

export interface IOpcionesCrearApp {
  combateService?: CombateService;
  simulacionService?: SimulacionService;
}

export function crearApp(opciones: IOpcionesCrearApp = {}): Express {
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

  app.use(
    '/api/v1/arena',
    crearArenaRoutes(opciones.combateService, opciones.simulacionService)
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
