import { Router, type Request, type Response } from 'express';
import { CombateService } from '../../../application/services/CombateService';
import { SimulacionService } from '../../../application/services/SimulacionService';
import { EstrategiaCombateEstandar } from '../../../domain/engine';
import { M3HttpClient } from '../../../infrastructure/clients/M3Client';
import {
  CombateRepository,
  EventoCombateRepository,
} from '../../../infrastructure/database/repositories';
import { CombateController } from '../controllers/CombateController';
import { SimulacionController } from '../controllers/SimulacionController';

function crearCombateServicePorDefecto(): CombateService {
  return new CombateService({
    combateRepository: new CombateRepository(),
    eventoCombateRepository: new EventoCombateRepository(),
    m3Client: new M3HttpClient(),
    estrategiaCombate: new EstrategiaCombateEstandar(),
  });
}

export function crearArenaRoutes(
  combateService?: CombateService,
  simulacionService?: SimulacionService
): Router {
  const router = Router();
  const combateController = new CombateController(
    combateService ?? crearCombateServicePorDefecto()
  );
  const simulacionController = new SimulacionController(
    simulacionService ?? new SimulacionService()
  );

  router.get('/', (_req: Request, res: Response) => {
    res.status(200).json({
      modulo: 'M4 - Arena de Combate 1v1 y Motor Estocástico',
      estado: 'core_inicializado',
      rutas_activas: [
        'POST /api/v1/arena/combates/crear (API 31)',
        'POST /api/v1/arena/combates/ejecutar-asalto (API 32)',
        'GET /api/v1/arena/combates/:id/estado (API 33)',
        'POST /api/v1/arena/combates/:id/finalizar (API 34)',
        'POST /api/v1/arena/simulacion/rapida (API 39)',
      ],
      rutas_pendientes: [],
    });
  });

  // APIs 31, 32, 33 y 34
  router.post('/combates/crear', combateController.crear);
  router.post('/combates/ejecutar-asalto', combateController.ejecutarAsalto);
  router.get('/combates/:id/estado', combateController.obtenerEstado);
  router.post('/combates/:id/finalizar', combateController.finalizar);

  // API 39 (en memoria, sin persistencia en BD)
  router.post('/simulacion/rapida', simulacionController.ejecutarSimulacionRapida);

  return router;
}

const arenaRoutes = crearArenaRoutes();

export { arenaRoutes };
