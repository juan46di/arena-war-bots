import type { ISnapshotRobot } from '../../domain/types';

/** Envoltorio genérico para estandarizar respuestas HTTP */
export interface RespuestaAPI<T> {
  ok: boolean;
  status: number;
  data: T;
  error?: string;
}

/* ================= MÓDULO 3 (Garaje y Billetera) ================= */

export type OperacionSaldo = 'DEBITO' | 'CREDITO';
export type MotivoEmbargoM3 = 'EMBARGO' | 'DEVOLUCION' | 'VENTA_EXPRESS';

// API 23: PUT /api/v1/jugadores/:id/saldo
export interface ActualizarSaldoRequest {
  monto: number;
  operacion: OperacionSaldo;
  concepto: string;
  referencia_operacion?: string;
}

export interface ActualizarSaldoResponse {
  jugador_id: string;
  saldo_anterior: number;
  nuevo_saldo: number;
}

// API 26: POST /api/v1/jugadores/:id/embargo-piezas
export interface EmbargoPiezasRequest {
  piezas_confiscadas_ids: string[];
  motivo?: MotivoEmbargoM3;
}

export interface EmbargoPiezasResponse {
  removidas: string[];
  inventario_actualizado: boolean;
}

/** Contrato completo hacia M3 (compatible con IM3Client existente) */
export interface IM3ClientExtendido {
  obtenerAlineacion(jugadorId: string): Promise<ISnapshotRobot[]>;
  actualizarSaldo(jugadorId: string, body: ActualizarSaldoRequest): Promise<ActualizarSaldoResponse>;
  embargarPiezas(jugadorId: string, body: EmbargoPiezasRequest): Promise<EmbargoPiezasResponse>;
}

/* ================= MÓDULO 2 (La Chatarrería) ================= */

export interface PiezaEmbargadaM2 {
  pieza_instancia_id: string;
  nombre_item?: string;
  tipo: string;
  precio_lista?: number;
  hp_restante: number;
}

// API 12: POST /api/v1/chatarreria/recepcion-desecho
export interface RecepcionDesechoRequest {
  robot_id: string;
  combate_id?: string;
  jugador_anterior_id?: string;
  piezas_embargadas: PiezaEmbargadaM2[];
  hp_restante: number;
}

export interface RecepcionDesechoResponse {
  recepcion_id: string;
  estado: 'TASADO';
}

/** Contrato completo hacia M2 */
export interface IM2Client {
  enviarDesecho(body: RecepcionDesechoRequest): Promise<RecepcionDesechoResponse>;
}