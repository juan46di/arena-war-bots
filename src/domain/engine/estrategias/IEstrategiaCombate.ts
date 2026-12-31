import type { ISnapshotRobot } from '../../types';
import type {
  IContextoAsalto,
  IEstadoCombateMotor,
  IResultadoAsalto,
  IResultadoCierreCombate,
  JugadorSlot,
} from '../types';

/**
 * Patrón Strategy: define el contrato común para intercambiar algoritmos
 * de resolución de asaltos, evaluación de cierre y desempate.
 */
export interface IEstrategiaCombate {
  readonly nombre: string;
  ejecutarAsalto(contexto: IContextoAsalto): IResultadoAsalto;
  evaluarResultadoCombate(estado: IEstadoCombateMotor): IResultadoCierreCombate | null;
  desempatar(robotP1: ISnapshotRobot | null, robotP2: ISnapshotRobot | null): JugadorSlot;
}
