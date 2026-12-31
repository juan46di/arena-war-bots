import { TipoPieza } from '../enums';
import type { ISnapshotPieza, ISnapshotRobot } from '../types';
import { DANO_NETO_MINIMO } from './clausuras';
import type { IStatsRobotSimulacion, JugadorSlot } from './types';

/**
 * Calcula la fracción de HP restante en [0, 1+]. Retorna 0 si hpMax <= 0.
 */
export function calcularPorcentajeHP(hpActual: number, hpMax: number): number {
  if (hpMax <= 0) {
    return 0;
  }

  return Math.max(0, hpActual) / hpMax;
}

/**
 * Regla de negocio no negociable: umbral estricto HP < 25%.
 * Exactamente 25% NO activa KO ni embargo.
 * Multiplicar por 4 evita imprecisiones de punto flotante en 0.25 exacto.
 */
export function estaPorDebajoUmbralKO(
  pieza: Pick<ISnapshotPieza, 'hp_actual' | 'hp_max'>
): boolean {
  if (pieza.hp_max <= 0) {
    return true;
  }

  return Math.max(0, pieza.hp_actual) * 4 < pieza.hp_max;
}

/**
 * Calcula el daño neto al chasis garantizando el piso mínimo de 5.
 */
export function calcularDanoNeto(danoBruto: number, mitigacion: number): number {
  return Math.max(DANO_NETO_MINIMO, Math.round(danoBruto - mitigacion));
}

export function clonarPieza(pieza: ISnapshotPieza): ISnapshotPieza {
  return { ...pieza };
}

export function clonarRobot(robot: ISnapshotRobot): ISnapshotRobot {
  return {
    ...robot,
    chasis: clonarPieza(robot.chasis),
    armas: robot.armas.map(clonarPieza),
    escudo: robot.escudo ? clonarPieza(robot.escudo) : robot.escudo ?? null,
  };
}

export function clonarAlineacion(robots: ISnapshotRobot[]): ISnapshotRobot[] {
  return robots.map(clonarRobot);
}

/**
 * Devuelve el primer robot operativo de la alineación (no fuera de combate y chasis >= 25% HP).
 */
export function obtenerRobotActivo(robots: ISnapshotRobot[]): ISnapshotRobot | null {
  for (const robot of robots) {
    if (!robot.fuera_de_combate && !estaPorDebajoUmbralKO(robot.chasis)) {
      return robot;
    }
  }

  return null;
}

export function tieneRobotsOperativos(robots: ISnapshotRobot[]): boolean {
  return obtenerRobotActivo(robots) !== null;
}

/**
 * Desempate oficial: gana el robot con mayor porcentaje de HP restante en el chasis.
 * Si el porcentaje es exactamente igual, se favorece a 'p1'.
 */
export function desempatarPorPorcentajeHP(
  robotP1: ISnapshotRobot | null,
  robotP2: ISnapshotRobot | null
): JugadorSlot {
  const pctP1 = robotP1 ? calcularPorcentajeHP(robotP1.chasis.hp_actual, robotP1.chasis.hp_max) : 0;
  const pctP2 = robotP2 ? calcularPorcentajeHP(robotP2.chasis.hp_actual, robotP2.chasis.hp_max) : 0;

  if (pctP2 > pctP1) {
    return 'p2';
  }

  return 'p1';
}

export function esSnapshotRobot(
  entrada: ISnapshotRobot | IStatsRobotSimulacion
): entrada is ISnapshotRobot {
  return 'chasis' in entrada && 'armas' in entrada;
}

/**
 * Convierte stats simplificados de simulación (API 39) o clona un ISnapshotRobot completo.
 * Garantiza que cada simulación parta de una copia limpia sin daño acumulado.
 */
export function normalizarRobotParaSimulacion(
  entrada: ISnapshotRobot | IStatsRobotSimulacion,
  idPorDefecto: string
): ISnapshotRobot {
  if (esSnapshotRobot(entrada)) {
    return clonarRobot(entrada);
  }

  const hpMax = Math.max(1, entrada.hp);
  const robotId = entrada.robot_id ?? idPorDefecto;
  const armaHp = Math.max(1, entrada.arma_hp ?? 100);
  const tieneEscudo = entrada.escudo_hp !== undefined || entrada.escudo_defensa !== undefined;
  const escudoHp = Math.max(1, entrada.escudo_hp ?? 100);

  return {
    robot_id: robotId,
    nombre: entrada.nombre ?? robotId,
    chasis: {
      pieza_id: `${robotId}-chasis`,
      nombre: `Chasis ${entrada.nombre ?? robotId}`,
      tipo: TipoPieza.CHASIS,
      hp_max: hpMax,
      hp_actual: hpMax,
      defensa: Math.max(0, entrada.defensa),
      equipada: true,
      marcada_embargo: false,
    },
    armas: [
      {
        pieza_id: `${robotId}-arma-1`,
        nombre: `Arma ${entrada.nombre ?? robotId}`,
        tipo: TipoPieza.ARMA,
        hp_max: armaHp,
        hp_actual: armaHp,
        dano: Math.max(0, entrada.dano),
        equipada: true,
        marcada_embargo: false,
      },
    ],
    escudo: tieneEscudo
      ? {
          pieza_id: `${robotId}-escudo`,
          nombre: `Escudo ${entrada.nombre ?? robotId}`,
          tipo: TipoPieza.ESCUDO,
          hp_max: escudoHp,
          hp_actual: escudoHp,
          defensa: Math.max(0, entrada.escudo_defensa ?? 0),
          equipada: true,
          marcada_embargo: false,
        }
      : null,
    fuera_de_combate: false,
  };
}
