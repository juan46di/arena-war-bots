import { EstadoCombate, MotivoCierre } from '../../enums';
import type { ISnapshotRobot } from '../../types';
import {
  crearCalculadoraDesgaste,
  crearGeneradorRNGDefensa,
  crearGeneradorRNGGolpe,
  FACTOR_DESGASTE_ARMA,
  FACTOR_DESGASTE_ESCUDO,
} from '../clausuras';
import {
  calcularDanoNeto,
  calcularPorcentajeHP,
  clonarAlineacion,
  desempatarPorPorcentajeHP,
  estaPorDebajoUmbralKO,
  obtenerRobotActivo,
  tieneRobotsOperativos,
} from '../reglasCombate';
import type {
  IContextoAsalto,
  IEstadoCombateMotor,
  IOpcionesMotor,
  IResultadoAsalto,
  IResultadoCierreCombate,
  JugadorSlot,
} from '../types';
import type { IEstrategiaCombate } from './IEstrategiaCombate';

export interface IOpcionesEstrategiaEstandar extends IOpcionesMotor {
  generarLog?: boolean;
}

function calcularAtaqueBase(robot: ISnapshotRobot): number {
  const danoArmas = robot.armas
    .filter((arma) => arma.equipada)
    .reduce((acum, arma) => acum + (arma.dano ?? 0), 0);

  return danoArmas + (robot.chasis.dano ?? 0);
}

function calcularDefensaBase(robot: ISnapshotRobot): number {
  const defensaEscudo = robot.escudo?.equipada ? (robot.escudo.defensa ?? 0) : 0;
  return (robot.chasis.defensa ?? 0) + defensaEscudo;
}

function redondearFactorRNG(valor: number): number {
  return Number(valor.toFixed(4));
}

function obtenerUltimoRobot(robots: ISnapshotRobot[]): ISnapshotRobot | null {
  return robots.length > 0 ? robots[robots.length - 1] : null;
}

/**
 * Estrategia estándar de combate 1v1 (API 32).
 * Aplica RNG exclusivo en servidor, daño neto mínimo de 5, desgaste de escudo (0.5)
 * y armas (0.2), y umbral estricto de KO/embargo HP < 25%.
 */
export class EstrategiaCombateEstandar implements IEstrategiaCombate {
  public readonly nombre: string = 'ESTANDAR';

  private readonly generarRNGGolpe: () => number;
  private readonly generarRNGDefensa: () => number;
  private readonly calcularDesgasteEscudo: (valorBase: number) => number;
  private readonly calcularDesgasteArma: (valorBase: number) => number;
  private readonly generarLog: boolean;

  constructor(opciones: IOpcionesEstrategiaEstandar = {}) {
    const randomFn = opciones.randomFn ?? Math.random;
    this.generarRNGGolpe = crearGeneradorRNGGolpe(randomFn);
    this.generarRNGDefensa = crearGeneradorRNGDefensa(randomFn);
    this.calcularDesgasteEscudo = crearCalculadoraDesgaste(FACTOR_DESGASTE_ESCUDO);
    this.calcularDesgasteArma = crearCalculadoraDesgaste(FACTOR_DESGASTE_ARMA);
    this.generarLog = opciones.generarLog ?? true;
  }

  public ejecutarAsalto(contexto: IContextoAsalto): IResultadoAsalto {
    const robotsP1 = clonarAlineacion(contexto.robots_p1);
    const robotsP2 = clonarAlineacion(contexto.robots_p2);
    const marcador = { p1: contexto.marcador.p1, p2: contexto.marcador.p2 };

    const activoP1 = obtenerRobotActivo(robotsP1);
    const activoP2 = obtenerRobotActivo(robotsP2);

    if (!activoP1 || !activoP2) {
      throw new Error('No hay robots operativos para ejecutar el asalto.');
    }

    const log: string[] = [];
    const piezasEmbargadasP1: string[] = [];
    const piezasEmbargadasP2: string[] = [];

    const ataqueBaseP1 = calcularAtaqueBase(activoP1);
    const ataqueBaseP2 = calcularAtaqueBase(activoP2);
    const defensaBaseP1 = calcularDefensaBase(activoP1);
    const defensaBaseP2 = calcularDefensaBase(activoP2);

    // RNG exclusivo en servidor
    const golpeP1 = this.generarRNGGolpe();
    const defensaP2 = this.generarRNGDefensa();
    const golpeP2 = this.generarRNGGolpe();
    const defensaP1 = this.generarRNGDefensa();

    const danoBrutoP1 = ataqueBaseP1 * golpeP1;
    const mitigacionP2 = defensaBaseP2 * defensaP2;
    const danoNetoP1 = calcularDanoNeto(danoBrutoP1, mitigacionP2);

    const danoBrutoP2 = ataqueBaseP2 * golpeP2;
    const mitigacionP1 = defensaBaseP1 * defensaP1;
    const danoNetoP2 = calcularDanoNeto(danoBrutoP2, mitigacionP1);

    // Daño neto al chasis
    activoP2.chasis.hp_actual = Math.max(0, activoP2.chasis.hp_actual - danoNetoP1);
    activoP1.chasis.hp_actual = Math.max(0, activoP1.chasis.hp_actual - danoNetoP2);

    if (this.generarLog) {
      log.push(
        `Asalto ${contexto.asalto_num}: P1 (${activoP1.robot_id}) inflige ${danoNetoP1} de daño neto a P2 (${activoP2.robot_id}).`
      );
      log.push(
        `Asalto ${contexto.asalto_num}: P2 (${activoP2.robot_id}) inflige ${danoNetoP2} de daño neto a P1 (${activoP1.robot_id}).`
      );
    }

    // Desgaste de escudos equipados (0.5 * daño neto recibido)
    this.aplicarDesgasteEscudo(activoP1, danoNetoP2, 'P1', piezasEmbargadasP1, log);
    this.aplicarDesgasteEscudo(activoP2, danoNetoP1, 'P2', piezasEmbargadasP2, log);

    // Desgaste de armas equipadas (0.2 * daño bruto infligido)
    this.aplicarDesgasteArmas(activoP1, danoBrutoP1, 'P1', piezasEmbargadasP1, log);
    this.aplicarDesgasteArmas(activoP2, danoBrutoP2, 'P2', piezasEmbargadasP2, log);

    // Evaluación de umbral estricto KO técnico (< 25%) en chasis
    const koP1 = this.evaluarKOChasis(activoP1, 'P1', piezasEmbargadasP1, log);
    const koP2 = this.evaluarKOChasis(activoP2, 'P2', piezasEmbargadasP2, log);

    // Determinación del ganador del asalto y actualización del marcador
    let ganadorAsalto: JugadorSlot | null = null;
    if (koP2 && !koP1) {
      ganadorAsalto = 'p1';
    } else if (koP1 && !koP2) {
      ganadorAsalto = 'p2';
    } else if (danoNetoP1 > danoNetoP2) {
      ganadorAsalto = 'p1';
    } else if (danoNetoP2 > danoNetoP1) {
      ganadorAsalto = 'p2';
    } else {
      const pctP1 = calcularPorcentajeHP(activoP1.chasis.hp_actual, activoP1.chasis.hp_max);
      const pctP2 = calcularPorcentajeHP(activoP2.chasis.hp_actual, activoP2.chasis.hp_max);
      if (pctP1 > pctP2) {
        ganadorAsalto = 'p1';
      } else if (pctP2 > pctP1) {
        ganadorAsalto = 'p2';
      }
    }

    if (ganadorAsalto === 'p1') {
      marcador.p1 += 1;
    } else if (ganadorAsalto === 'p2') {
      marcador.p2 += 1;
    }

    if (this.generarLog) {
      log.push(
        ganadorAsalto
          ? `Ganador del asalto ${contexto.asalto_num}: ${ganadorAsalto.toUpperCase()}. Marcador: ${marcador.p1}-${marcador.p2}.`
          : `Asalto ${contexto.asalto_num} empatado. Marcador: ${marcador.p1}-${marcador.p2}.`
      );
    }

    return {
      asalto_num: contexto.asalto_num,
      dano_p1: danoNetoP1,
      dano_p2: danoNetoP2,
      dano_bruto_p1: Number(danoBrutoP1.toFixed(2)),
      dano_bruto_p2: Number(danoBrutoP2.toFixed(2)),
      hp_restante_p1: activoP1.chasis.hp_actual,
      hp_restante_p2: activoP2.chasis.hp_actual,
      rng_golpe: redondearFactorRNG((golpeP1 + golpeP2) / 2),
      rng_defensa: redondearFactorRNG((defensaP1 + defensaP2) / 2),
      detalles_rng: {
        golpe_p1: redondearFactorRNG(golpeP1),
        defensa_p2: redondearFactorRNG(defensaP2),
        golpe_p2: redondearFactorRNG(golpeP2),
        defensa_p1: redondearFactorRNG(defensaP1),
      },
      ganador_asalto: ganadorAsalto,
      marcador,
      ko_p1: koP1,
      ko_p2: koP2,
      piezas_embargadas_p1: piezasEmbargadasP1,
      piezas_embargadas_p2: piezasEmbargadasP2,
      robots_p1: robotsP1,
      robots_p2: robotsP2,
      log,
    };
  }

  public evaluarResultadoCombate(estado: IEstadoCombateMotor): IResultadoCierreCombate | null {
    const operativosP1 = tieneRobotsOperativos(estado.robots_p1);
    const operativosP2 = tieneRobotsOperativos(estado.robots_p2);
    const marcador = { p1: estado.marcador.p1, p2: estado.marcador.p2 };

    if (!operativosP2 && operativosP1) {
      return {
        estado: EstadoCombate.FINALIZADO,
        ganador: 'p1',
        perdedor: 'p2',
        motivo: MotivoCierre.KO,
        marcador,
        asaltos_jugados: estado.asalto_actual,
      };
    }

    if (!operativosP1 && operativosP2) {
      return {
        estado: EstadoCombate.FINALIZADO,
        ganador: 'p2',
        perdedor: 'p1',
        motivo: MotivoCierre.KO,
        marcador,
        asaltos_jugados: estado.asalto_actual,
      };
    }

    if (!operativosP1 && !operativosP2) {
      const ganador = this.desempatar(
        obtenerUltimoRobot(estado.robots_p1),
        obtenerUltimoRobot(estado.robots_p2)
      );
      return {
        estado: EstadoCombate.FINALIZADO,
        ganador,
        perdedor: ganador === 'p1' ? 'p2' : 'p1',
        motivo: MotivoCierre.KO,
        marcador,
        asaltos_jugados: estado.asalto_actual,
      };
    }

    if (marcador.p1 >= 2) {
      return {
        estado: EstadoCombate.FINALIZADO,
        ganador: 'p1',
        perdedor: 'p2',
        motivo: MotivoCierre.PUNTOS,
        marcador,
        asaltos_jugados: estado.asalto_actual,
      };
    }

    if (marcador.p2 >= 2) {
      return {
        estado: EstadoCombate.FINALIZADO,
        ganador: 'p2',
        perdedor: 'p1',
        motivo: MotivoCierre.PUNTOS,
        marcador,
        asaltos_jugados: estado.asalto_actual,
      };
    }

    if (estado.asalto_actual >= 3) {
      let ganador: JugadorSlot;
      if (marcador.p1 > marcador.p2) {
        ganador = 'p1';
      } else if (marcador.p2 > marcador.p1) {
        ganador = 'p2';
      } else {
        ganador = this.desempatar(
          obtenerRobotActivo(estado.robots_p1),
          obtenerRobotActivo(estado.robots_p2)
        );
      }

      return {
        estado: EstadoCombate.FINALIZADO,
        ganador,
        perdedor: ganador === 'p1' ? 'p2' : 'p1',
        motivo: MotivoCierre.PUNTOS,
        marcador,
        asaltos_jugados: estado.asalto_actual,
      };
    }

    return null;
  }

  public desempatar(robotP1: ISnapshotRobot | null, robotP2: ISnapshotRobot | null): JugadorSlot {
    return desempatarPorPorcentajeHP(robotP1, robotP2);
  }

  private aplicarDesgasteEscudo(
    robot: ISnapshotRobot,
    danoNetoRecibido: number,
    etiqueta: 'P1' | 'P2',
    piezasEmbargadas: string[],
    log: string[]
  ): void {
    const escudo = robot.escudo;
    if (!escudo || !escudo.equipada) {
      return;
    }

    const desgaste = this.calcularDesgasteEscudo(danoNetoRecibido);
    escudo.hp_actual = Math.max(0, escudo.hp_actual - desgaste);

    if (this.generarLog) {
      log.push(
        `Escudo ${escudo.pieza_id} de ${etiqueta} sufre ${desgaste} de desgaste (HP: ${escudo.hp_actual}/${escudo.hp_max}).`
      );
    }

    if (estaPorDebajoUmbralKO(escudo)) {
      escudo.equipada = false;
      escudo.marcada_embargo = true;
      piezasEmbargadas.push(escudo.pieza_id);

      if (this.generarLog) {
        log.push(
          `Escudo ${escudo.pieza_id} de ${etiqueta} cayó por debajo del 25% HP: desequipado y marcado para embargo.`
        );
      }
    }
  }

  private aplicarDesgasteArmas(
    robot: ISnapshotRobot,
    danoBrutoInfligido: number,
    etiqueta: 'P1' | 'P2',
    piezasEmbargadas: string[],
    log: string[]
  ): void {
    const desgaste = this.calcularDesgasteArma(danoBrutoInfligido);

    for (const arma of robot.armas) {
      if (!arma.equipada) {
        continue;
      }

      arma.hp_actual = Math.max(0, arma.hp_actual - desgaste);

      if (this.generarLog) {
        log.push(
          `Arma ${arma.pieza_id} de ${etiqueta} sufre ${desgaste} de desgaste (HP: ${arma.hp_actual}/${arma.hp_max}).`
        );
      }

      if (estaPorDebajoUmbralKO(arma)) {
        arma.equipada = false;
        arma.marcada_embargo = true;
        piezasEmbargadas.push(arma.pieza_id);

        if (this.generarLog) {
          log.push(
            `Arma ${arma.pieza_id} de ${etiqueta} cayó por debajo del 25% HP: desequipada y marcada para embargo.`
          );
        }
      }
    }
  }

  private evaluarKOChasis(
    robot: ISnapshotRobot,
    etiqueta: 'P1' | 'P2',
    piezasEmbargadas: string[],
    log: string[]
  ): boolean {
    if (!estaPorDebajoUmbralKO(robot.chasis)) {
      return false;
    }

    robot.chasis.marcada_embargo = true;
    robot.fuera_de_combate = true;
    piezasEmbargadas.push(robot.chasis.pieza_id);

    if (this.generarLog) {
      log.push(
        `KO técnico: chasis ${robot.chasis.pieza_id} de ${etiqueta} (${robot.robot_id}) cayó por debajo del 25% HP (${robot.chasis.hp_actual}/${robot.chasis.hp_max}).`
      );
    }

    return true;
  }
}
