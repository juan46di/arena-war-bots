export {
  calcularDesgasteArma,
  calcularDesgasteEscudo,
  crearCalculadoraDesgaste,
  crearGeneradorRNG,
  crearGeneradorRNGDefensa,
  crearGeneradorRNGGolpe,
  DANO_NETO_MINIMO,
  FACTOR_DESGASTE_ARMA,
  FACTOR_DESGASTE_ESCUDO,
  RANGO_RNG_DEFENSA,
  RANGO_RNG_GOLPE,
  UMBRAL_KO_PORCENTAJE,
} from './clausuras';

export {
  calcularDanoNeto,
  calcularPorcentajeHP,
  clonarAlineacion,
  clonarPieza,
  clonarRobot,
  desempatarPorPorcentajeHP,
  esSnapshotRobot,
  estaPorDebajoUmbralKO,
  normalizarRobotParaSimulacion,
  obtenerRobotActivo,
  tieneRobotsOperativos,
} from './reglasCombate';

export { ContextoCombate } from './estrategias/ContextoCombate';
export {
  EstrategiaCombateEstandar,
  type IOpcionesEstrategiaEstandar,
} from './estrategias/EstrategiaCombateEstandar';
export { EstrategiaSimulacionRapida } from './estrategias/EstrategiaSimulacionRapida';
export type { IEstrategiaCombate } from './estrategias/IEstrategiaCombate';

export { pasosCombateGen, simuladorCombatesGen } from './generadores';

export type {
  IContextoAsalto,
  IDetalleRNGAsalto,
  IEstadoCombateMotor,
  IOpcionesMotor,
  IResultadoAsalto,
  IResultadoCierreCombate,
  IResultadoCombateSintetico,
  IResumenSimulacionRapida,
  IStatsRobotSimulacion,
  JugadorSlot,
} from './types';
