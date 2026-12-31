import { Router, type Request, type Response } from 'express';

const arenaRoutes = Router();

arenaRoutes.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    modulo: 'M4 - Arena de Combate 1v1 y Motor Estocástico',
    estado: 'core_inicializado',
    rutas_pendientes: [
      'POST /api/v1/arena/combates/crear (API 31)',
      'POST /api/v1/arena/combates/ejecutar-asalto (API 32)',
      'GET /api/v1/arena/combates/:id/estado (API 33)',
      'POST /api/v1/arena/combates/:id/finalizar (API 34)',
      'POST /api/v1/arena/simulacion/rapida (API 39)',
    ],
  });
});

// TODO (feature/juan-apis-combate):
// - POST /combates/crear (API 31)
// - POST /combates/ejecutar-asalto (API 32)
// - GET /combates/:id/estado (API 33)
// - POST /combates/:id/finalizar (API 34)

// TODO (feature/juan-simulacion-rapida):
// - POST /simulacion/rapida (API 39)

export { arenaRoutes };
