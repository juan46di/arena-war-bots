import { randomUUID } from 'crypto';
import {
  calcularPorcentajeHP,
  clonarAlineacion,
  ContextoCombate,
  EstrategiaCombateEstandar,
  obtenerRobotActivo,
  tieneRobotsOperativos,
  type IEstrategiaCombate,
  type JugadorSlot,
} from '../../domain/engine';
import { EstadoCombate, MotivoCierre } from '../../domain/enums';
import type { ICombate, IEventoCombate, IMarcador, ISnapshotPieza, ISnapshotRobot } from '../../domain/types';
import type { IM3Client } from '../../infrastructure/clients/M3Client';
import type { CombateRepository } from '../../infrastructure/database/repositories/CombateRepository';
import type { EventoCombateRepository } from '../../infrastructure/database/repositories/EventoCombateRepository';
import { AppError } from '../../interfaces/http/middlewares/errorHandler';

export interface ICrearCombateInput {
  combate_id?: string;
  jugador_p1_id: string;
  jugador_p2_id: string;
}

export interface IEjecutarAsaltoInput {
  combate_id: string;
  tipo_accion?: string;
}

export interface IRespuestaEjecutarAsalto {
  combate_id: string;
  asalto_num: number;
  dano_p1: number;
  dano_p2: number;
  hp_restante_p1: number;
  hp_restante_p2: number;
  rng_golpe: number;
  rng_defensa: number;
  marcador: IMarcador;
  ganador_asalto: JugadorSlot | null;
  ko_p1: boolean;
  ko_p2: boolean;
  piezas_embargadas_p1: string[];
  piezas_embargadas_p2: string[];
  combate_concluido: boolean;
  motivo_sugerido: MotivoCierre | null;
  log: string[];
}

export interface ISnapshotPiezaHP {
  pieza_id: string;
  hp_actual: number;
  hp_max: number;
  porcentaje_hp: number;
  equipada: boolean;
  marcada_embargo: boolean;
}

export interface ISnapshotRobotHP {
  robot_id: string;
  fuera_de_combate: boolean;
  chasis: ISnapshotPiezaHP;
  armas: ISnapshotPiezaHP[];
  escudo: ISnapshotPiezaHP | null;
}

export interface IRespuestaEstadoCombate {
  combate_id: string;
  estado: EstadoCombate;
  asalto_actual: number;
  marcador: IMarcador;
  jugador_p1_id: string;
  jugador_p2_id: string;
  robots_p1: ISnapshotRobot[];
  robots_p2: ISnapshotRobot[];
  snapshots_hp: {
    p1: ISnapshotRobotHP[];
    p2: ISnapshotRobotHP[];
  };
  ganador_id: string | null;
  perdedor_id: string | null;
  motivo: MotivoCierre | null;
  iniciado_en: Date;
  finalizado_en: Date | null;
  eventos: IEventoCombate[];
}

export interface IResumenEmbargosJugador {
  robots_embargados: string[];
  piezas_embargadas: string[];
}

export interface IRespuestaFinalizarCombate {
  combate_id: string;
  estado: EstadoCombate.FINALIZADO;
  ganador_id: string;
  perdedor_id: string;
  motivo: MotivoCierre;
  marcador: IMarcador;
  asalto_actual: number;
  iniciado_en: Date;
  finalizado_en: Date;
  embargos: {
    p1: IResumenEmbargosJugador;
    p2: IResumenEmbargosJugador;
  };
}

export interface ICombateServiceDeps {
  combateRepository: Pick<CombateRepository, 'crear' | 'buscarPorCombateId' | 'actualizarPorCombateId'>;
  eventoCombateRepository: Pick<EventoCombateRepository, 'crear' | 'buscarPorCombateId'>;
  m3Client: IM3Client;
  estrategiaCombate?: IEstrategiaCombate;
}

function mapearPiezaHP(pieza: ISnapshotPieza): ISnapshotPiezaHP {
  return {
    pieza_id: pieza.pieza_id,
    hp_actual: pieza.hp_actual,
    hp_max: pieza.hp_max,
    porcentaje_hp: Number((calcularPorcentajeHP(pieza.hp_actual, pieza.hp_max) * 100).toFixed(2)),
    equipada: pieza.equipada,
    marcada_embargo: pieza.marcada_embargo ?? false,
  };
}

function mapearRobotsHP(robots: ISnapshotRobot[]): ISnapshotRobotHP[] {
  return robots.map((robot) => ({
    robot_id: robot.robot_id,
    fuera_de_combate: robot.fuera_de_combate ?? false,
    chasis: mapearPiezaHP(robot.chasis),
    armas: robot.armas.map(mapearPiezaHP),
    escudo: robot.escudo ? mapearPiezaHP(robot.escudo) : null,
  }));
}

function calcularEmbargosJugador(robots: ISnapshotRobot[]): IResumenEmbargosJugador {
  const robotsEmbargados: string[] = [];
  const piezasEmbargadas: string[] = [];

  for (const robot of robots) {
    if (robot.fuera_de_combate || robot.chasis.marcada_embargo) {
      robotsEmbargados.push(robot.robot_id);
    }

    for (const arma of robot.armas) {
      if (arma.marcada_embargo) {
        piezasEmbargadas.push(arma.pieza_id);
      }
    }

    if (robot.escudo?.marcada_embargo) {
      piezasEmbargadas.push(robot.escudo.pieza_id);
    }
  }

  return {
    robots_embargados: robotsEmbargados,
    piezas_embargadas: piezasEmbargadas,
  };
}

export class CombateService {
  private readonly combateRepository: Pick<
    CombateRepository,
    'crear' | 'buscarPorCombateId' | 'actualizarPorCombateId'
  >;
  private readonly eventoCombateRepository: Pick<
    EventoCombateRepository,
    'crear' | 'buscarPorCombateId'
  >;
  private readonly m3Client: IM3Client;
  private readonly contextoCombate: ContextoCombate;

  constructor(deps: ICombateServiceDeps) {
    this.combateRepository = deps.combateRepository;
    this.eventoCombateRepository = deps.eventoCombateRepository;
    this.m3Client = deps.m3Client;
    this.contextoCombate = new ContextoCombate(
      deps.estrategiaCombate ?? new EstrategiaCombateEstandar()
    );
  }

  /**
   * API 31: Crea la sala 1v1 y guarda los snapshots de alineación provenientes de M3.
   */
  public async crearCombate(input: ICrearCombateInput): Promise<ICombate> {
    const p1 = typeof input.jugador_p1_id === 'string' ? input.jugador_p1_id.trim() : '';
    const p2 = typeof input.jugador_p2_id === 'string' ? input.jugador_p2_id.trim() : '';

    if (!p1 || !p2 || p1 === p2) {
      throw new AppError(
        'jugador_p1_id y jugador_p2_id son obligatorios y deben ser jugadores distintos.',
        400,
        'JUGADORES_INVALIDOS'
      );
    }

    let combateId: string;
    if (input.combate_id !== undefined) {
      if (typeof input.combate_id !== 'string' || input.combate_id.trim() === '') {
        throw new AppError(
          'combate_id debe ser un string no vacío.',
          400,
          'COMBATE_ID_REQUERIDO'
        );
      }
      combateId = input.combate_id.trim();

      const existente = await this.combateRepository.buscarPorCombateId(combateId);
      if (existente) {
        throw new AppError(
          `Ya existe un combate registrado con el ID "${combateId}".`,
          409,
          'COMBATE_DUPLICADO'
        );
      }
    } else {
      combateId = `cmb-${randomUUID()}`;
    }

    const [alineacionP1, alineacionP2] = await Promise.all([
      this.m3Client.obtenerAlineacion(p1),
      this.m3Client.obtenerAlineacion(p2),
    ]);

    if (!tieneRobotsOperativos(alineacionP1) || !tieneRobotsOperativos(alineacionP2)) {
      throw new AppError(
        'Ambos jugadores deben contar con al menos un robot operativo (chasis con HP >= 25%).',
        400,
        'ALINEACION_INVALIDA'
      );
    }

    return this.combateRepository.crear({
      combate_id: combateId,
      jugador_p1_id: p1,
      jugador_p2_id: p2,
      robots_p1: clonarAlineacion(alineacionP1),
      robots_p2: clonarAlineacion(alineacionP2),
      estado: EstadoCombate.EN_PROGRESO,
      asalto_actual: 0,
      marcador: { p1: 0, p2: 0 },
      iniciado_en: new Date(),
    });
  }

  /**
   * API 32: Ejecuta un asalto con RNG exclusivo en servidor y persiste el evento.
   */
  public async ejecutarAsalto(input: IEjecutarAsaltoInput): Promise<IRespuestaEjecutarAsalto> {
    const combateId = typeof input.combate_id === 'string' ? input.combate_id.trim() : '';
    if (!combateId) {
      throw new AppError('El campo combate_id es obligatorio.', 400, 'COMBATE_ID_REQUERIDO');
    }

    const combate = await this.combateRepository.buscarPorCombateId(combateId);
    if (!combate) {
      throw new AppError(
        `No se encontró un combate con el ID "${combateId}".`,
        404,
        'COMBATE_NO_ENCONTRADO'
      );
    }

    if (combate.estado === EstadoCombate.FINALIZADO) {
      throw new AppError(
        `El combate "${combateId}" ya está finalizado.`,
        409,
        'COMBATE_YA_FINALIZADO'
      );
    }

    const estadoPrevioCierre = this.contextoCombate.evaluarResultadoCombate({
      asalto_actual: combate.asalto_actual,
      marcador: combate.marcador,
      robots_p1: combate.robots_p1,
      robots_p2: combate.robots_p2,
    });

    if (combate.asalto_actual >= 3 || estadoPrevioCierre !== null) {
      throw new AppError(
        `El combate "${combateId}" ya cumplió condición de cierre y debe finalizarse.`,
        409,
        'COMBATE_CONCLUIDO_PENDIENTE_CIERRE'
      );
    }

    if (!tieneRobotsOperativos(combate.robots_p1) || !tieneRobotsOperativos(combate.robots_p2)) {
      throw new AppError(
        `No hay robots operativos suficientes para ejecutar un nuevo asalto en "${combateId}".`,
        409,
        'SIN_ROBOTS_OPERATIVOS'
      );
    }

    const resultado = this.contextoCombate.ejecutarAsalto({
      asalto_num: combate.asalto_actual + 1,
      robots_p1: combate.robots_p1,
      robots_p2: combate.robots_p2,
      marcador: combate.marcador,
    });

    const tipoAccion =
      typeof input.tipo_accion === 'string' && input.tipo_accion.trim() !== ''
        ? input.tipo_accion.trim()
        : 'ASALTO';

    await this.eventoCombateRepository.crear({
      combate_id: combate.combate_id,
      asalto_num: resultado.asalto_num,
      tipo_accion: tipoAccion,
      dano_p1: resultado.dano_p1,
      dano_p2: resultado.dano_p2,
      hp_restante_p1: resultado.hp_restante_p1,
      hp_restante_p2: resultado.hp_restante_p2,
      rng_golpe: resultado.rng_golpe,
      rng_defensa: resultado.rng_defensa,
      creado_en: new Date(),
    });

    await this.combateRepository.actualizarPorCombateId(combate.combate_id, {
      robots_p1: resultado.robots_p1,
      robots_p2: resultado.robots_p2,
      asalto_actual: resultado.asalto_num,
      marcador: resultado.marcador,
    });

    const cierre = this.contextoCombate.evaluarResultadoCombate({
      asalto_actual: resultado.asalto_num,
      marcador: resultado.marcador,
      robots_p1: resultado.robots_p1,
      robots_p2: resultado.robots_p2,
    });

    return {
      combate_id: combate.combate_id,
      asalto_num: resultado.asalto_num,
      dano_p1: resultado.dano_p1,
      dano_p2: resultado.dano_p2,
      hp_restante_p1: resultado.hp_restante_p1,
      hp_restante_p2: resultado.hp_restante_p2,
      rng_golpe: resultado.rng_golpe,
      rng_defensa: resultado.rng_defensa,
      marcador: resultado.marcador,
      ganador_asalto: resultado.ganador_asalto,
      ko_p1: resultado.ko_p1,
      ko_p2: resultado.ko_p2,
      piezas_embargadas_p1: resultado.piezas_embargadas_p1,
      piezas_embargadas_p2: resultado.piezas_embargadas_p2,
      combate_concluido: cierre !== null,
      motivo_sugerido: cierre?.motivo ?? null,
      log: resultado.log,
    };
  }

  /**
   * API 33: Retorna estado actual, marcador, asalto, snapshots de HP e historial de eventos.
   */
  public async obtenerEstadoCombate(combateId: string): Promise<IRespuestaEstadoCombate> {
    const idLimpio = typeof combateId === 'string' ? combateId.trim() : '';
    if (!idLimpio) {
      throw new AppError('El identificador del combate es obligatorio.', 400, 'COMBATE_ID_REQUERIDO');
    }

    const combate = await this.combateRepository.buscarPorCombateId(idLimpio);
    if (!combate) {
      throw new AppError(
        `No se encontró un combate con el ID "${idLimpio}".`,
        404,
        'COMBATE_NO_ENCONTRADO'
      );
    }

    const eventos = await this.eventoCombateRepository.buscarPorCombateId(combate.combate_id);

    return {
      combate_id: combate.combate_id,
      estado: combate.estado,
      asalto_actual: combate.asalto_actual,
      marcador: combate.marcador,
      jugador_p1_id: combate.jugador_p1_id,
      jugador_p2_id: combate.jugador_p2_id,
      robots_p1: combate.robots_p1,
      robots_p2: combate.robots_p2,
      snapshots_hp: {
        p1: mapearRobotsHP(combate.robots_p1),
        p2: mapearRobotsHP(combate.robots_p2),
      },
      ganador_id: combate.ganador_id ?? null,
      perdedor_id: combate.perdedor_id ?? null,
      motivo: combate.motivo ?? null,
      iniciado_en: combate.iniciado_en,
      finalizado_en: combate.finalizado_en ?? null,
      eventos,
    };
  }

  /**
   * API 34: Finaliza el combate validando coincidencia estricta entre :id y body.combate_id.
   */
  public async finalizarCombate(
    idRuta: string,
    bodyCombateId: string
  ): Promise<IRespuestaFinalizarCombate> {
    const idParam = typeof idRuta === 'string' ? idRuta.trim() : '';
    const idBody = typeof bodyCombateId === 'string' ? bodyCombateId.trim() : '';

    if (!idParam || !idBody) {
      throw new AppError(
        'El parámetro :id de la ruta y combate_id del body son obligatorios.',
        400,
        'COMBATE_ID_REQUERIDO'
      );
    }

    if (idParam !== idBody) {
      throw new AppError(
        'El combate_id del body no coincide con el :id de la ruta.',
        400,
        'COMBATE_ID_NO_COINCIDE'
      );
    }

    const combate = await this.combateRepository.buscarPorCombateId(idParam);
    if (!combate) {
      throw new AppError(
        `No se encontró un combate con el ID "${idParam}".`,
        404,
        'COMBATE_NO_ENCONTRADO'
      );
    }

    if (combate.estado === EstadoCombate.FINALIZADO) {
      throw new AppError(
        `El combate "${idParam}" ya se encuentra finalizado.`,
        409,
        'COMBATE_YA_FINALIZADO'
      );
    }

    const cierreEvaluado = this.contextoCombate.evaluarResultadoCombate({
      asalto_actual: combate.asalto_actual,
      marcador: combate.marcador,
      robots_p1: combate.robots_p1,
      robots_p2: combate.robots_p2,
    });

    let ganadorSlot: JugadorSlot;
    let motivo: MotivoCierre;

    if (cierreEvaluado) {
      ganadorSlot = cierreEvaluado.ganador;
      motivo = cierreEvaluado.motivo;
    } else {
      if (combate.asalto_actual === 0) {
        throw new AppError(
          'No se puede finalizar un combate sin asaltos ejecutados.',
          409,
          'COMBATE_SIN_ASALTOS'
        );
      }

      if (combate.marcador.p1 > combate.marcador.p2) {
        ganadorSlot = 'p1';
      } else if (combate.marcador.p2 > combate.marcador.p1) {
        ganadorSlot = 'p2';
      } else {
        ganadorSlot = this.contextoCombate.desempatar(
          obtenerRobotActivo(combate.robots_p1),
          obtenerRobotActivo(combate.robots_p2)
        );
      }
      motivo = MotivoCierre.PUNTOS;
    }

    const ganadorId = ganadorSlot === 'p1' ? combate.jugador_p1_id : combate.jugador_p2_id;
    const perdedorId = ganadorSlot === 'p1' ? combate.jugador_p2_id : combate.jugador_p1_id;
    const finalizadoEn = new Date();

    await this.combateRepository.actualizarPorCombateId(combate.combate_id, {
      estado: EstadoCombate.FINALIZADO,
      ganador_id: ganadorId,
      perdedor_id: perdedorId,
      motivo,
      finalizado_en: finalizadoEn,
    });

    return {
      combate_id: combate.combate_id,
      estado: EstadoCombate.FINALIZADO,
      ganador_id: ganadorId,
      perdedor_id: perdedorId,
      motivo,
      marcador: combate.marcador,
      asalto_actual: combate.asalto_actual,
      iniciado_en: combate.iniciado_en,
      finalizado_en: finalizadoEn,
      embargos: {
        p1: calcularEmbargosJugador(combate.robots_p1),
        p2: calcularEmbargosJugador(combate.robots_p2),
      },
    };
  }
}
