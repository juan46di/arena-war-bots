import type { NextFunction, Request, Response } from 'express';
import type { SimulacionService } from '../../../application/services/SimulacionService';
import { AppError } from '../middlewares/errorHandler';

const CAMPOS_PROHIBIDOS_SIMULACION = [
  'rng_golpe',
  'rng_defensa',
  'winrate_a',
  'winrate_b',
  'promedio_asaltos',
  'resultado',
] as const;

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export class SimulacionController {
  private readonly simulacionService: SimulacionService;

  constructor(simulacionService: SimulacionService) {
    this.simulacionService = simulacionService;
  }

  public ejecutarSimulacionRapida = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!esObjetoPlano(req.body)) {
        throw new AppError(
          'El cuerpo de la petición debe ser un objeto JSON válido.',
          400,
          'BODY_INVALIDO'
        );
      }

      for (const campo of CAMPOS_PROHIBIDOS_SIMULACION) {
        if (Object.prototype.hasOwnProperty.call(req.body, campo)) {
          throw new AppError(
            'No se permiten factores RNG ni resultados enviados desde el cliente.',
            400,
            'RNG_CLIENTE_NO_PERMITIDO'
          );
        }
      }

      const resultado = this.simulacionService.simularRapida({
        stats_robot_a: req.body.stats_robot_a as never,
        stats_robot_b: req.body.stats_robot_b as never,
        cantidad: req.body.cantidad as number | undefined,
      });

      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };
}
