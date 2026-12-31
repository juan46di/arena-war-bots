import type { NextFunction, Request, Response } from 'express';
import type { CombateService } from '../../../application/services/CombateService';
import { AppError } from '../middlewares/errorHandler';

const CAMPOS_PROHIBIDOS_RNG_CLIENTE = [
  'rng_golpe',
  'rng_defensa',
  'dano_p1',
  'dano_p2',
  'ganador_id',
  'resultado',
] as const;

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export class CombateController {
  private readonly combateService: CombateService;

  constructor(combateService: CombateService) {
    this.combateService = combateService;
  }

  public crear = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!esObjetoPlano(req.body)) {
        throw new AppError(
          'El cuerpo de la petición debe ser un objeto JSON válido.',
          400,
          'BODY_INVALIDO'
        );
      }

      const combate = await this.combateService.crearCombate({
        combate_id: req.body.combate_id as string | undefined,
        jugador_p1_id: req.body.jugador_p1_id as string,
        jugador_p2_id: req.body.jugador_p2_id as string,
      });

      res.status(201).json(combate);
    } catch (error) {
      next(error);
    }
  };

  public ejecutarAsalto = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!esObjetoPlano(req.body)) {
        throw new AppError(
          'El cuerpo de la petición debe ser un objeto JSON válido.',
          400,
          'BODY_INVALIDO'
        );
      }

      for (const campo of CAMPOS_PROHIBIDOS_RNG_CLIENTE) {
        if (Object.prototype.hasOwnProperty.call(req.body, campo)) {
          throw new AppError(
            'No se permiten factores RNG ni resultados enviados desde el cliente.',
            400,
            'RNG_CLIENTE_NO_PERMITIDO'
          );
        }
      }

      const resultado = await this.combateService.ejecutarAsalto({
        combate_id: req.body.combate_id as string,
        tipo_accion: req.body.tipo_accion as string | undefined,
      });

      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  public obtenerEstado = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const estado = await this.combateService.obtenerEstadoCombate(req.params.id);
      res.status(200).json(estado);
    } catch (error) {
      next(error);
    }
  };

  public finalizar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const idRuta = req.params.id;
      if (!esObjetoPlano(req.body) || typeof req.body.combate_id !== 'string' || !req.body.combate_id.trim()) {
        throw new AppError(
          'El campo combate_id del body es obligatorio y debe ser un string no vacío.',
          400,
          'COMBATE_ID_REQUERIDO'
        );
      }

      const resultado = await this.combateService.finalizarCombate(idRuta, req.body.combate_id);
      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };
}
