import { describe, expect, it, vi } from 'vitest';
import { CombateService } from '../../src/application/services/CombateService';
import {
  clonarAlineacion,
  EstrategiaCombateEstandar,
} from '../../src/domain/engine';
import { EstadoCombate, MotivoCierre, TipoPieza } from '../../src/domain/enums';
import type { ICombate, IEventoCombate, ISnapshotRobot } from '../../src/domain/types';
import { M3HttpClient, type IM3Client } from '../../src/infrastructure/clients/M3Client';
import { AppError } from '../../src/interfaces/http/middlewares/errorHandler';

function crearRobot(
  id: string,
  overrides: Partial<ISnapshotRobot> = {}
): ISnapshotRobot {
  return {
    robot_id: id,
    nombre: id,
    chasis: {
      pieza_id: `${id}-ch`,
      tipo: TipoPieza.CHASIS,
      hp_max: 100,
      hp_actual: 100,
      defensa: 10,
      equipada: true,
    },
    armas: [
      {
        pieza_id: `${id}-arm`,
        tipo: TipoPieza.ARMA,
        hp_max: 100,
        hp_actual: 100,
        dano: 35,
        equipada: true,
      },
    ],
    escudo: {
      pieza_id: `${id}-esc`,
      tipo: TipoPieza.ESCUDO,
      hp_max: 100,
      hp_actual: 100,
      defensa: 10,
      equipada: true,
    },
    fuera_de_combate: false,
    ...overrides,
  };
}

function crearRepositoriosEnMemoria() {
  const combates = new Map<string, ICombate>();
  const eventos: IEventoCombate[] = [];

  const combateRepository = {
    crear: vi.fn(async (datos: Partial<ICombate>): Promise<ICombate> => {
      const doc: ICombate = {
        combate_id: datos.combate_id!,
        jugador_p1_id: datos.jugador_p1_id!,
        jugador_p2_id: datos.jugador_p2_id!,
        robots_p1: clonarAlineacion(datos.robots_p1 ?? []),
        robots_p2: clonarAlineacion(datos.robots_p2 ?? []),
        estado: datos.estado ?? EstadoCombate.EN_PROGRESO,
        asalto_actual: datos.asalto_actual ?? 0,
        marcador: datos.marcador ? { ...datos.marcador } : { p1: 0, p2: 0 },
        ganador_id: datos.ganador_id,
        perdedor_id: datos.perdedor_id,
        motivo: datos.motivo,
        iniciado_en: datos.iniciado_en ?? new Date(),
        finalizado_en: datos.finalizado_en,
      };
      combates.set(doc.combate_id, doc);
      return structuredClone(doc);
    }),
    buscarPorCombateId: vi.fn(async (combateId: string): Promise<ICombate | null> => {
      const encontrado = combates.get(combateId);
      return encontrado ? structuredClone(encontrado) : null;
    }),
    actualizarPorCombateId: vi.fn(
      async (combateId: string, actualizacion: Record<string, unknown>): Promise<ICombate | null> => {
        const actual = combates.get(combateId);
        if (!actual) {
          return null;
        }
        const actualizado: ICombate = {
          ...actual,
          ...(actualizacion as Partial<ICombate>),
        };
        combates.set(combateId, actualizado);
        return structuredClone(actualizado);
      }
    ),
  };

  const eventoCombateRepository = {
    crear: vi.fn(async (datos: Partial<IEventoCombate>): Promise<IEventoCombate> => {
      const ev: IEventoCombate = {
        combate_id: datos.combate_id!,
        asalto_num: datos.asalto_num!,
        tipo_accion: datos.tipo_accion,
        dano_p1: datos.dano_p1!,
        dano_p2: datos.dano_p2!,
        hp_restante_p1: datos.hp_restante_p1!,
        hp_restante_p2: datos.hp_restante_p2!,
        rng_golpe: datos.rng_golpe!,
        rng_defensa: datos.rng_defensa!,
        creado_en: datos.creado_en ?? new Date(),
      };
      eventos.push(ev);
      return structuredClone(ev);
    }),
    buscarPorCombateId: vi.fn(async (combateId: string): Promise<IEventoCombate[]> => {
      return eventos
        .filter((ev) => ev.combate_id === combateId)
        .sort((a, b) => a.asalto_num - b.asalto_num || a.creado_en.getTime() - b.creado_en.getTime())
        .map((ev) => structuredClone(ev));
    }),
  };

  return { combates, eventos, combateRepository, eventoCombateRepository };
}

function crearM3Mock(alineaciones: Record<string, ISnapshotRobot[]>): IM3Client {
  return {
    obtenerAlineacion: vi.fn(async (jugadorId: string) => {
      return clonarAlineacion(alineaciones[jugadorId] ?? []);
    }),
  };
}

describe('M3HttpClient', () => {
  it('soporta respuesta en array directo y normaliza defaults', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify([
          {
            robot_id: 'bot-1',
            chasis: {
              pieza_id: 'ch-1',
              tipo: TipoPieza.CHASIS,
              hp_max: 100,
              hp_actual: 100,
            },
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const client = new M3HttpClient('http://m3.local/', fetchMock as unknown as typeof fetch);
    const robots = await client.obtenerAlineacion('player 1');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://m3.local/robots/alineacion?jugador_id=player%201',
      expect.objectContaining({ method: 'GET' })
    );
    expect(robots).toHaveLength(1);
    expect(robots[0].armas).toEqual([]);
    expect(robots[0].escudo).toBeNull();
    expect(robots[0].fuera_de_combate).toBe(false);
  });

  it('soporta respuesta envuelta en { robots }', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ robots: [crearRobot('bot-wrap')] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const client = new M3HttpClient('http://m3.local', fetchMock as unknown as typeof fetch);
    const robots = await client.obtenerAlineacion('p1');
    expect(robots[0].robot_id).toBe('bot-wrap');
  });

  it('lanza AppError 502 ante HTTP 500, error de red o estructura inválida', async () => {
    const fetch500 = vi.fn(async () => new Response('fail', { status: 500 }));
    const c500 = new M3HttpClient('http://m3.local', fetch500 as unknown as typeof fetch);
    await expect(c500.obtenerAlineacion('p1')).rejects.toMatchObject<Partial<AppError>>({
      statusCode: 502,
      code: 'M3_UNAVAILABLE',
    });

    const fetchRed = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    });
    const cRed = new M3HttpClient('http://m3.local', fetchRed as unknown as typeof fetch);
    await expect(cRed.obtenerAlineacion('p1')).rejects.toMatchObject<Partial<AppError>>({
      statusCode: 502,
      code: 'M3_UNAVAILABLE',
    });

    const fetchInvalido = vi.fn(async () =>
      new Response(JSON.stringify({ dato: 'inesperado' }), { status: 200 })
    );
    const cInvalido = new M3HttpClient('http://m3.local', fetchInvalido as unknown as typeof fetch);
    await expect(cInvalido.obtenerAlineacion('p1')).rejects.toMatchObject<Partial<AppError>>({
      statusCode: 502,
      code: 'M3_INVALID_RESPONSE',
    });
  });
});

describe('CombateService (APIs 31, 32, 33 y 34)', () => {
  it('API 31: crea combate consultando M3 y valida errores 400/409', async () => {
    const { combateRepository, eventoCombateRepository } = crearRepositoriosEnMemoria();
    const m3Client = crearM3Mock({
      p1: [crearRobot('bot-p1')],
      p2: [crearRobot('bot-p2')],
      sin_bots: [crearRobot('bot-ko', { fuera_de_combate: true })],
    });

    const service = new CombateService({
      combateRepository,
      eventoCombateRepository,
      m3Client,
    });

    const creado = await service.crearCombate({
      combate_id: 'cmb-test-1',
      jugador_p1_id: 'p1',
      jugador_p2_id: 'p2',
    });

    expect(creado.combate_id).toBe('cmb-test-1');
    expect(creado.estado).toBe(EstadoCombate.EN_PROGRESO);
    expect(creado.asalto_actual).toBe(0);
    expect(creado.marcador).toEqual({ p1: 0, p2: 0 });
    expect(m3Client.obtenerAlineacion).toHaveBeenCalledWith('p1');
    expect(m3Client.obtenerAlineacion).toHaveBeenCalledWith('p2');

    // Mismo jugador -> 400
    await expect(
      service.crearCombate({ jugador_p1_id: 'p1', jugador_p2_id: 'p1' })
    ).rejects.toMatchObject({ statusCode: 400, code: 'JUGADORES_INVALIDOS' });

    // Duplicado -> 409
    await expect(
      service.crearCombate({ combate_id: 'cmb-test-1', jugador_p1_id: 'p1', jugador_p2_id: 'p2' })
    ).rejects.toMatchObject({ statusCode: 409, code: 'COMBATE_DUPLICADO' });

    // Sin robots operativos -> 400
    await expect(
      service.crearCombate({ jugador_p1_id: 'p1', jugador_p2_id: 'sin_bots' })
    ).rejects.toMatchObject({ statusCode: 400, code: 'ALINEACION_INVALIDA' });
  });

  it('API 32 y 33: ejecuta asalto, persiste evento, actualiza estado y devuelve snapshots_hp', async () => {
    const { combateRepository, eventoCombateRepository, eventos } = crearRepositoriosEnMemoria();
    const m3Client = crearM3Mock({
      p1: [crearRobot('bot-p1')],
      p2: [crearRobot('bot-p2')],
    });
    const estrategia = new EstrategiaCombateEstandar({ randomFn: () => 0.7 });

    const service = new CombateService({
      combateRepository,
      eventoCombateRepository,
      m3Client,
      estrategiaCombate: estrategia,
    });

    const creado = await service.crearCombate({ jugador_p1_id: 'p1', jugador_p2_id: 'p2' });
    const asalto = await service.ejecutarAsalto({ combate_id: creado.combate_id });

    expect(asalto.asalto_num).toBe(1);
    expect(asalto.rng_golpe).toBeGreaterThanOrEqual(0.5);
    expect(asalto.rng_golpe).toBeLessThanOrEqual(1.2);
    expect(asalto.rng_defensa).toBeGreaterThanOrEqual(0.3);
    expect(asalto.rng_defensa).toBeLessThanOrEqual(1.0);
    expect(eventos).toHaveLength(1);
    expect(eventos[0].tipo_accion).toBe('ASALTO');

    const estado = await service.obtenerEstadoCombate(creado.combate_id);
    expect(estado.asalto_actual).toBe(1);
    expect(estado.eventos).toHaveLength(1);
    expect(estado.snapshots_hp.p1[0].chasis.porcentaje_hp).toBeCloseTo(
      (asalto.hp_restante_p1 / 100) * 100,
      2
    );
    expect(estado.snapshots_hp.p2[0].chasis.porcentaje_hp).toBeCloseTo(
      (asalto.hp_restante_p2 / 100) * 100,
      2
    );

    await expect(service.obtenerEstadoCombate('no-existe')).rejects.toMatchObject({
      statusCode: 404,
      code: 'COMBATE_NO_ENCONTRADO',
    });
    await expect(service.ejecutarAsalto({ combate_id: 'no-existe' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'COMBATE_NO_ENCONTRADO',
    });
  });

  it('API 34: cierra por KO, reporta embargos y rechaza inconsistencias o reintentos', async () => {
    const { combateRepository, eventoCombateRepository } = crearRepositoriosEnMemoria();
    const p1Fuerte = crearRobot('bot-p1', {
      chasis: {
        pieza_id: 'p1-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 200,
        hp_actual: 200,
        defensa: 20,
        equipada: true,
      },
      armas: [
        {
          pieza_id: 'p1-arm',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 100,
          dano: 100,
          equipada: true,
        },
      ],
    });
    const p2Fragil = crearRobot('bot-p2', {
      chasis: {
        pieza_id: 'p2-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 100,
        hp_actual: 50,
        defensa: 0,
        equipada: true,
      },
      escudo: {
        pieza_id: 'p2-esc',
        tipo: TipoPieza.ESCUDO,
        hp_max: 100,
        hp_actual: 30,
        defensa: 0,
        equipada: true,
      },
    });

    const service = new CombateService({
      combateRepository,
      eventoCombateRepository,
      m3Client: crearM3Mock({ p1: [p1Fuerte], p2: [p2Fragil] }),
      estrategiaCombate: new EstrategiaCombateEstandar({ randomFn: () => 0.8 }),
    });

    const creado = await service.crearCombate({
      combate_id: 'cmb-ko',
      jugador_p1_id: 'p1',
      jugador_p2_id: 'p2',
    });

    // No se puede finalizar sin asaltos
    await expect(service.finalizarCombate('cmb-ko', 'cmb-ko')).rejects.toMatchObject({
      statusCode: 409,
      code: 'COMBATE_SIN_ASALTOS',
    });

    // ID mismatch -> 400
    await expect(service.finalizarCombate('cmb-ko', 'otro-id')).rejects.toMatchObject({
      statusCode: 400,
      code: 'COMBATE_ID_NO_COINCIDE',
    });

    const asalto = await service.ejecutarAsalto({ combate_id: 'cmb-ko' });
    expect(asalto.ko_p2).toBe(true);
    expect(asalto.combate_concluido).toBe(true);
    expect(asalto.motivo_sugerido).toBe(MotivoCierre.KO);

    // No se permite otro asalto cuando ya cumplió condición de cierre
    await expect(service.ejecutarAsalto({ combate_id: 'cmb-ko' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'COMBATE_CONCLUIDO_PENDIENTE_CIERRE',
    });

    const cierre = await service.finalizarCombate('cmb-ko', 'cmb-ko');
    expect(cierre.estado).toBe(EstadoCombate.FINALIZADO);
    expect(cierre.ganador_id).toBe('p1');
    expect(cierre.perdedor_id).toBe('p2');
    expect(cierre.motivo).toBe(MotivoCierre.KO);
    expect(cierre.embargos.p2.robots_embargados).toContain('bot-p2');
    expect(cierre.embargos.p2.piezas_embargadas).toContain('p2-esc');

    // Reintentar cierre o asalto -> 409
    await expect(service.finalizarCombate('cmb-ko', 'cmb-ko')).rejects.toMatchObject({
      statusCode: 409,
      code: 'COMBATE_YA_FINALIZADO',
    });
    await expect(service.ejecutarAsalto({ combate_id: 'cmb-ko' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'COMBATE_YA_FINALIZADO',
    });
  });

  it('API 34: desempata por puntos y % de HP tras 3 asaltos empatados', async () => {
    const { combateRepository, eventoCombateRepository } = crearRepositoriosEnMemoria();
    const service = new CombateService({
      combateRepository,
      eventoCombateRepository,
      m3Client: crearM3Mock({
        p1: [crearRobot('bot-p1')],
        p2: [crearRobot('bot-p2')],
      }),
      estrategiaCombate: new EstrategiaCombateEstandar({ randomFn: () => 0 }),
    });

    const creado = await service.crearCombate({
      combate_id: 'cmb-puntos',
      jugador_p1_id: 'p1',
      jugador_p2_id: 'p2',
    });

    await service.ejecutarAsalto({ combate_id: creado.combate_id });
    await service.ejecutarAsalto({ combate_id: creado.combate_id });
    await service.ejecutarAsalto({ combate_id: creado.combate_id });

    const cierre = await service.finalizarCombate('cmb-puntos', 'cmb-puntos');
    expect(cierre.motivo).toBe(MotivoCierre.PUNTOS);
    expect(cierre.asalto_actual).toBe(3);
    expect(['p1', 'p2']).toContain(cierre.ganador_id);
  });
});
