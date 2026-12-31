import type { ISnapshotRobot } from '../../types';
import { simuladorCombatesGen } from '../generadores';
import type {
  IContextoAsalto,
  IEstadoCombateMotor,
  IOpcionesMotor,
  IResultadoAsalto,
  IResultadoCierreCombate,
  IResumenSimulacionRapida,
  IStatsRobotSimulacion,
  JugadorSlot,
} from '../types';
import { EstrategiaCombateEstandar } from './EstrategiaCombateEstandar';
import type { IEstrategiaCombate } from './IEstrategiaCombate';

/**
 * Estrategia optimizada para simulación rápida en memoria (API 39).
 * Reutiliza exactamente las mismas fórmulas de RNG, daño mínimo y desgaste
 * que `EstrategiaCombateEstandar`, omitiendo la construcción de logs narrativos.
 */
export class EstrategiaSimulacionRapida implements IEstrategiaCombate {
  public readonly nombre: string = 'SIMULACION_RAPIDA';

  private readonly motorInterno: EstrategiaCombateEstandar;

  constructor(opciones: IOpcionesMotor = {}) {
    this.motorInterno = new EstrategiaCombateEstandar({
      ...opciones,
      generarLog: false,
    });
  }

  public ejecutarAsalto(contexto: IContextoAsalto): IResultadoAsalto {
    return this.motorInterno.ejecutarAsalto(contexto);
  }

  public evaluarResultadoCombate(estado: IEstadoCombateMotor): IResultadoCierreCombate | null {
    return this.motorInterno.evaluarResultadoCombate(estado);
  }

  public desempatar(robotP1: ISnapshotRobot | null, robotP2: ISnapshotRobot | null): JugadorSlot {
    return this.motorInterno.desempatar(robotP1, robotP2);
  }

  /**
   * Ejecuta `n` combates sintéticos en memoria consumiendo `simuladorCombatesGen`
   * sin persistir nada en base de datos ni mutar los robots de entrada.
   */
  public ejecutarSimulacion(
    robotA: ISnapshotRobot | IStatsRobotSimulacion,
    robotB: ISnapshotRobot | IStatsRobotSimulacion,
    n = 100
  ): IResumenSimulacionRapida {
    let victoriasA = 0;
    let victoriasB = 0;
    let sumaAsaltos = 0;
    let totalCombates = 0;

    for (const combate of simuladorCombatesGen(robotA, robotB, n, this)) {
      totalCombates += 1;
      sumaAsaltos += combate.asaltos_jugados;
      if (combate.ganador === 'A') {
        victoriasA += 1;
      } else {
        victoriasB += 1;
      }
    }

    const winrateA = totalCombates > 0 ? Number(((victoriasA / totalCombates) * 100).toFixed(2)) : 0;
    const winrateB = totalCombates > 0 ? Number(((victoriasB / totalCombates) * 100).toFixed(2)) : 0;
    const promedioAsaltos =
      totalCombates > 0 ? Number((sumaAsaltos / totalCombates).toFixed(2)) : 0;

    return {
      total_combates: totalCombates,
      victorias_a: victoriasA,
      victorias_b: victoriasB,
      winrate_a: winrateA,
      winrate_b: winrateB,
      promedio_asaltos: promedioAsaltos,
    };
  }
}
