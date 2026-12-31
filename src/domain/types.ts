import type {
  EstadoCombate,
  EstadoLiquidacion,
  EstadoSuscripcion,
  EventoWebhook,
  MotivoCierre,
  TipoPieza,
} from './enums';

/**
 * Snapshot de una pieza (chasis, arma o escudo) proveniente de M3.
 * Todos los IDs externos se manejan como string para mantener desacoplamiento.
 */
export interface ISnapshotPieza {
  pieza_id: string;
  nombre?: string;
  tipo: TipoPieza;
  hp_max: number;
  hp_actual: number;
  dano?: number;
  defensa?: number;
  equipada: boolean;
  marcada_embargo?: boolean;
}

/**
 * Snapshot de un robot proveniente de M3 (GET /robots/alineacion).
 */
export interface ISnapshotRobot {
  robot_id: string;
  nombre?: string;
  chasis: ISnapshotPieza;
  armas: ISnapshotPieza[];
  escudo?: ISnapshotPieza | null;
  fuera_de_combate?: boolean;
}

export interface IMarcador {
  p1: number;
  p2: number;
}

/**
 * Colección `combates` en `arena_combate_db`.
 */
export interface ICombate {
  combate_id: string;
  jugador_p1_id: string;
  jugador_p2_id: string;
  robots_p1: ISnapshotRobot[];
  robots_p2: ISnapshotRobot[];
  estado: EstadoCombate;
  asalto_actual: number;
  marcador: IMarcador;
  ganador_id?: string;
  perdedor_id?: string;
  motivo?: MotivoCierre;
  iniciado_en: Date;
  finalizado_en?: Date;
}

/**
 * Colección `eventos_combate` en `arena_combate_db`.
 */
export interface IEventoCombate {
  combate_id: string;
  asalto_num: number;
  tipo_accion?: string;
  dano_p1: number;
  dano_p2: number;
  hp_restante_p1: number;
  hp_restante_p2: number;
  rng_golpe: number;
  rng_defensa: number;
  creado_en: Date;
}

/**
 * Colección `liquidaciones` en `arena_combate_db`.
 */
export interface ILiquidacion {
  combate_id: string;
  ganador_id: string;
  perdedor_id: string;
  premio_ganador: number;
  premio_participante: number;
  estado: EstadoLiquidacion;
  creado_en: Date;
  actualizado_en: Date;
}

/**
 * Colección `suscripciones` en `arena_combate_db`.
 */
export interface ISuscripcion {
  suscripcion_id: string;
  modulo_suscriptor: string;
  callback_url: string;
  eventos: EventoWebhook[];
  estado: EstadoSuscripcion;
  creado_en: Date;
}
