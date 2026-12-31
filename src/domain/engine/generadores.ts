import type { ISnapshotRobot } from '../types';
import { EstrategiaSimulacionRapida } from './estrategias/EstrategiaSimulacionRapida';
import type { IEstrategiaCombate } from './estrategias/IEstrategiaCombate';
import {
  calcularPorcentajeHP,
  clonarAlineacion,
  normalizarRobotParaSimulacion,
  obtenerRobotActivo,
} from './reglasCombate';
import type {
  IResultadoAsalto,
  IResultadoCierreCombate,
  IResultadoCombateSintetico,
  IStatsRobotSimulacion,
} from './types';

/**
 * Función generadora (Generator) para ejecución perezosa asalto por asalto.
 * Cede cada `IResultadoAsalto` mediante `yield` y devuelve `IResultadoCierreCombate`
 * al concluir (Best of 3 o KO técnico).
 */
export function* pasosCombateGen(
  robotsP1: ISnapshotRobot[],
  robotsP2: ISnapshotRobot[],
  estrategia: IEstrategiaCombate
): Generator<IResultadoAsalto, IResultadoCierreCombate, void> {
  let estadoRobotsP1 = clonarAlineacion(robotsP1);
  let estadoRobotsP2 = clonarAlineacion(robotsP2);
  let marcador = { p1: 0, p2: 0 };

  for (let asaltoNum = 1; asaltoNum <= 3; asaltoNum += 1) {
    const resultado = estrategia.ejecutarAsalto({
      asalto_num: asaltoNum,
      robots_p1: estadoRobotsP1,
      robots_p2: estadoRobotsP2,
      marcador,
    });

    estadoRobotsP1 = resultado.robots_p1;
    estadoRobotsP2 = resultado.robots_p2;
    marcador = resultado.marcador;

    yield resultado;

    const cierre = estrategia.evaluarResultadoCombate({
      asalto_actual: asaltoNum,
      marcador,
      robots_p1: estadoRobotsP1,
      robots_p2: estadoRobotsP2,
    });

    if (cierre) {
      return cierre;
    }
  }

  const cierreForzado = estrategia.evaluarResultadoCombate({
    asalto_actual: 3,
    marcador,
    robots_p1: estadoRobotsP1,
    robots_p2: estadoRobotsP2,
  });

  if (!cierreForzado) {
    throw new Error('El combate no pudo cerrarse tras 3 asaltos.');
  }

  return cierreForzado;
}

/**
 * Función generadora (Generator) que produce perezosamente `n` combates sintéticos
 * en memoria (API 39). Cada iteración clona/normaliza los robots para garantizar
 * que no se muten las entradas ni se acumule daño entre combates.
 */
export function* simuladorCombatesGen(
  robotA: ISnapshotRobot | IStatsRobotSimulacion,
  robotB: ISnapshotRobot | IStatsRobotSimulacion,
  n = 100,
  estrategia?: IEstrategiaCombate
): Generator<IResultadoCombateSintetico, void, void> {
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`El número de combates n debe ser un entero >= 1. Recibido: ${n}.`);
  }

  const estrategiaActiva = estrategia ?? new EstrategiaSimulacionRapida();

  for (let numeroCombate = 1; numeroCombate <= n; numeroCombate += 1) {
    const clonA = normalizarRobotParaSimulacion(robotA, 'sim-robot-a');
    const clonB = normalizarRobotParaSimulacion(robotB, 'sim-robot-b');

    const generadorPasos = pasosCombateGen([clonA], [clonB], estrategiaActiva);
    let paso = generadorPasos.next();
    let ultimoAsalto: IResultadoAsalto | null = null;

    while (!paso.done) {
      ultimoAsalto = paso.value;
      paso = generadorPasos.next();
    }

    const cierre = paso.value;
    const robotFinalA = ultimoAsalto
      ? (obtenerRobotActivo(ultimoAsalto.robots_p1) ?? ultimoAsalto.robots_p1[0] ?? clonA)
      : clonA;
    const robotFinalB = ultimoAsalto
      ? (obtenerRobotActivo(ultimoAsalto.robots_p2) ?? ultimoAsalto.robots_p2[0] ?? clonB)
      : clonB;

    yield {
      numero_combate: numeroCombate,
      ganador: cierre.ganador === 'p1' ? 'A' : 'B',
      motivo: cierre.motivo,
      asaltos_jugados: cierre.asaltos_jugados,
      marcador: { p1: cierre.marcador.p1, p2: cierre.marcador.p2 },
      hp_porcentaje_final_a: Number(
        (calcularPorcentajeHP(robotFinalA.chasis.hp_actual, robotFinalA.chasis.hp_max) * 100).toFixed(2)
      ),
      hp_porcentaje_final_b: Number(
        (calcularPorcentajeHP(robotFinalB.chasis.hp_actual, robotFinalB.chasis.hp_max) * 100).toFixed(2)
      ),
    };
  }
}
