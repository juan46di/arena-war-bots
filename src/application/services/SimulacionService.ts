import {
  esSnapshotRobot,
  estaPorDebajoUmbralKO,
  EstrategiaSimulacionRapida,
  type IStatsRobotSimulacion,
} from '../../domain/engine';
import type { ISnapshotRobot } from '../../domain/types';
import { AppError } from '../../interfaces/http/middlewares/errorHandler';

export interface ISimulacionRapidaInput {
  stats_robot_a: ISnapshotRobot | IStatsRobotSimulacion;
  stats_robot_b: ISnapshotRobot | IStatsRobotSimulacion;
  cantidad?: number;
}

export interface IRespuestaSimulacionRapida {
  winrate_a: number;
  winrate_b: number;
  promedio_asaltos: number;
  total_combates: number;
  victorias_a: number;
  victorias_b: number;
  persistido_en_bd: false;
  duracion_ms: number;
}

const CANTIDAD_DEFAULT = 100;
const CANTIDAD_MIN = 1;
const CANTIDAD_MAX = 1000;

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

function validarPiezaSnapshot(pieza: unknown, etiqueta: string): void {
  if (!esObjetoPlano(pieza)) {
    throw new AppError(
      `Stats inválidos: ${etiqueta} debe ser un objeto válido.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (
    !esNumeroFinito(pieza.hp_max) ||
    pieza.hp_max < 1 ||
    !esNumeroFinito(pieza.hp_actual) ||
    pieza.hp_actual < 0
  ) {
    throw new AppError(
      `Stats inválidos: ${etiqueta} debe tener hp_max >= 1 y hp_actual >= 0.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }
}

function validarRobotEntrada(entrada: unknown, nombreCampo: string): ISnapshotRobot | IStatsRobotSimulacion {
  if (!esObjetoPlano(entrada)) {
    throw new AppError(
      `El campo ${nombreCampo} es obligatorio y debe ser un objeto válido.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (esSnapshotRobot(entrada as unknown as ISnapshotRobot | IStatsRobotSimulacion)) {
    const robot = entrada as unknown as ISnapshotRobot;

    validarPiezaSnapshot(robot.chasis, `${nombreCampo}.chasis`);

    if (estaPorDebajoUmbralKO(robot.chasis)) {
      throw new AppError(
        `Stats inválidos: ${nombreCampo}.chasis debe iniciar operativo (HP >= 25%).`,
        400,
        'STATS_ROBOT_INVALIDOS'
      );
    }

    if (!Array.isArray(robot.armas)) {
      throw new AppError(
        `Stats inválidos: ${nombreCampo}.armas debe ser un arreglo.`,
        400,
        'STATS_ROBOT_INVALIDOS'
      );
    }

    robot.armas.forEach((arma, idx) => {
      validarPiezaSnapshot(arma, `${nombreCampo}.armas[${idx}]`);
    });

    if (robot.escudo !== undefined && robot.escudo !== null) {
      validarPiezaSnapshot(robot.escudo, `${nombreCampo}.escudo`);
    }

    return robot;
  }

  if (!esNumeroFinito(entrada.hp) || entrada.hp < 1) {
    throw new AppError(
      `Stats inválidos: ${nombreCampo}.hp debe ser un número finito >= 1.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (!esNumeroFinito(entrada.dano) || entrada.dano < 0) {
    throw new AppError(
      `Stats inválidos: ${nombreCampo}.dano debe ser un número finito >= 0.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (!esNumeroFinito(entrada.defensa) || entrada.defensa < 0) {
    throw new AppError(
      `Stats inválidos: ${nombreCampo}.defensa debe ser un número finito >= 0.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (entrada.escudo_hp !== undefined && (!esNumeroFinito(entrada.escudo_hp) || entrada.escudo_hp < 1)) {
    throw new AppError(
      `Stats inválidos: ${nombreCampo}.escudo_hp debe ser un número finito >= 1.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (
    entrada.escudo_defensa !== undefined &&
    (!esNumeroFinito(entrada.escudo_defensa) || entrada.escudo_defensa < 0)
  ) {
    throw new AppError(
      `Stats inválidos: ${nombreCampo}.escudo_defensa debe ser un número finito >= 0.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  if (entrada.arma_hp !== undefined && (!esNumeroFinito(entrada.arma_hp) || entrada.arma_hp < 1)) {
    throw new AppError(
      `Stats inválidos: ${nombreCampo}.arma_hp debe ser un número finito >= 1.`,
      400,
      'STATS_ROBOT_INVALIDOS'
    );
  }

  return entrada as unknown as IStatsRobotSimulacion;
}

function validarCantidad(cantidad: unknown): number {
  if (cantidad === undefined) {
    return CANTIDAD_DEFAULT;
  }

  if (
    typeof cantidad !== 'number' ||
    !Number.isInteger(cantidad) ||
    cantidad < CANTIDAD_MIN ||
    cantidad > CANTIDAD_MAX
  ) {
    throw new AppError(
      `El campo cantidad debe ser un número entero entre ${CANTIDAD_MIN} y ${CANTIDAD_MAX}.`,
      400,
      'CANTIDAD_INVALIDA'
    );
  }

  return cantidad;
}

/**
 * Servicio de simulación rápida en memoria (API 39).
 * Deliberadamente no importa Mongoose ni repositorios para garantizar cero persistencia en BD.
 */
export class SimulacionService {
  private readonly estrategia: EstrategiaSimulacionRapida;

  constructor(estrategia: EstrategiaSimulacionRapida = new EstrategiaSimulacionRapida()) {
    this.estrategia = estrategia;
  }

  public simularRapida(input: ISimulacionRapidaInput): IRespuestaSimulacionRapida {
    const robotA = validarRobotEntrada(input.stats_robot_a, 'stats_robot_a');
    const robotB = validarRobotEntrada(input.stats_robot_b, 'stats_robot_b');
    const cantidad = validarCantidad(input.cantidad);

    const inicio = performance.now();
    const resumen = this.estrategia.ejecutarSimulacion(robotA, robotB, cantidad);
    const duracionMs = Number((performance.now() - inicio).toFixed(2));

    return {
      winrate_a: resumen.winrate_a,
      winrate_b: resumen.winrate_b,
      promedio_asaltos: resumen.promedio_asaltos,
      total_combates: resumen.total_combates,
      victorias_a: resumen.victorias_a,
      victorias_b: resumen.victorias_b,
      persistido_en_bd: false,
      duracion_ms: duracionMs,
    };
  }
}
