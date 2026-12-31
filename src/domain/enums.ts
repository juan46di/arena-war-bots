/**
 * Enums de dominio del Módulo 4 (Arena de Combate 1v1 y RNG).
 * Evitan magic strings a lo largo del modelo de datos, repositorios y servicios.
 */

export enum EstadoCombate {
  EN_PROGRESO = 'EN_PROGRESO',
  FINALIZADO = 'FINALIZADO',
}

export enum MotivoCierre {
  KO = 'KO',
  PUNTOS = 'PUNTOS',
}

export enum EstadoLiquidacion {
  PENDIENTE = 'PENDIENTE',
  COMPLETADA = 'COMPLETADA',
  ERROR = 'ERROR',
}

export enum TipoPieza {
  CHASIS = 'CHASIS',
  ARMA = 'ARMA',
  ESCUDO = 'ESCUDO',
}

export enum EventoWebhook {
  FIN_DE_PELEA = 'FIN_DE_PELEA',
  EMBARGO = 'EMBARGO',
}

export enum EstadoSuscripcion {
  ACTIVA = 'ACTIVA',
}
