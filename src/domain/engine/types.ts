import type { EstadoCombate, MotivoCierre } from '../enums';
import type { IMarcador, ISnapshotRobot } from '../types';

export type JugadorSlot = 'p1' | 'p2';

/**
 * Representación simplificada de un robot para simulación rápida en memoria (API 39).
 */
export interface IStatsRobotSimulacion {
  robot_id?: string;
  nombre?: string;
  hp: number;
  dano: number;
  defensa: number;
  escudo_hp?: number;
  escudo_defensa?: number;
  arma_hp?: number;
}

export interface IDetalleRNGAsalto {
  golpe_p1: number;
  defensa_p2: number;
  golpe_p2: number;
  defensa_p1: number;
}

export interface IContextoAsalto {
  asalto_num: number;
  robots_p1: ISnapshotRobot[];
  robots_p2: ISnapshotRobot[];
  marcador: IMarcador;
}

/**
 * Resultado inmutable de ejecutar un asalto.
 * Convención de daños alineada con `eventos_combate`:
 * - `dano_p1`: daño neto infligido por P1 al chasis de P2.
 * - `dano_p2`: daño neto infligido por P2 al chasis de P1.
 */
export interface IResultadoAsalto {
  asalto_num: number;
  dano_p1: number;
  dano_p2: number;
  dano_bruto_p1: number;
  dano_bruto_p2: number;
  hp_restante_p1: number;
  hp_restante_p2: number;
  rng_golpe: number;
  rng_defensa: number;
  detalles_rng: IDetalleRNGAsalto;
  ganador_asalto: JugadorSlot | null;
  marcador: IMarcador;
  ko_p1: boolean;
  ko_p2: boolean;
  piezas_embargadas_p1: string[];
  piezas_embargadas_p2: string[];
  robots_p1: ISnapshotRobot[];
  robots_p2: ISnapshotRobot[];
  log: string[];
}

export interface IEstadoCombateMotor {
  asalto_actual: number;
  marcador: IMarcador;
  robots_p1: ISnapshotRobot[];
  robots_p2: ISnapshotRobot[];
}

export interface IResultadoCierreCombate {
  estado: EstadoCombate.FINALIZADO;
  ganador: JugadorSlot;
  perdedor: JugadorSlot;
  motivo: MotivoCierre;
  marcador: IMarcador;
  asaltos_jugados: number;
}

export interface IResultadoCombateSintetico {
  numero_combate: number;
  ganador: 'A' | 'B';
  motivo: MotivoCierre;
  asaltos_jugados: number;
  marcador: IMarcador;
  hp_porcentaje_final_a: number;
  hp_porcentaje_final_b: number;
}

export interface IResumenSimulacionRapida {
  total_combates: number;
  victorias_a: number;
  victorias_b: number;
  winrate_a: number;
  winrate_b: number;
  promedio_asaltos: number;
}

export interface IOpcionesMotor {
  randomFn?: () => number;
}
