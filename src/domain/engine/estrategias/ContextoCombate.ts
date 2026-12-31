import type { ISnapshotRobot } from '../../types';
import type {
  IContextoAsalto,
  IEstadoCombateMotor,
  IResultadoAsalto,
  IResultadoCierreCombate,
  JugadorSlot,
} from '../types';
import type { IEstrategiaCombate } from './IEstrategiaCombate';

/**
 * Contexto del patrón Strategy: delega la resolución del combate a la estrategia
 * activa y permite intercambiarla en tiempo de ejecución.
 */
export class ContextoCombate {
  private estrategia: IEstrategiaCombate;

  constructor(estrategia: IEstrategiaCombate) {
    this.estrategia = estrategia;
  }

  public obtenerEstrategia(): IEstrategiaCombate {
    return this.estrategia;
  }

  public establecerEstrategia(estrategia: IEstrategiaCombate): void {
    this.estrategia = estrategia;
  }

  public ejecutarAsalto(contexto: IContextoAsalto): IResultadoAsalto {
    return this.estrategia.ejecutarAsalto(contexto);
  }

  public evaluarResultadoCombate(estado: IEstadoCombateMotor): IResultadoCierreCombate | null {
    return this.estrategia.evaluarResultadoCombate(estado);
  }

  public desempatar(robotP1: ISnapshotRobot | null, robotP2: ISnapshotRobot | null): JugadorSlot {
    return this.estrategia.desempatar(robotP1, robotP2);
  }
}
