import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { CombateService } from '../../src/application/services/CombateService';
import { clonarAlineacion, EstrategiaCombateEstandar } from '../../src/domain/engine';
import { EstadoCombate, TipoPieza } from '../../src/domain/enums';
import type { ICombate, IEventoCombate, ISnapshotRobot } from '../../src/domain/types';
import { crearApp } from '../../src/interfaces/http/app';

function crearRobot(id: string): ISnapshotRobot {
  return {
    robot_id: id,
    nombre: id,
    chasis: {
      pieza_id: `${id}-ch`,
      tipo: TipoPieza.CHASIS,
      hp_max: 120,
      hp_actual: 120,
      defensa: 10,
      equipada: true,
    },
    armas: [
      {
        pieza_id: `${id}-arm`,
        tipo: TipoPieza.ARMA,
        hp_max: 100,
        hp_actual: 100,
        dano: 30,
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
  };
}

function crearAppDePrueba() {
  const combates = new Map<string, ICombate>();
  const eventos: IEventoCombate[] = [];

  const combateService = new CombateService({
    combateRepository: {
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
          iniciado_en: datos.iniciado_en ?? new Date(),
        };
        combates.set(doc.combate_id, doc);
        return structuredClone(doc);
      }),
      buscarPorCombateId: vi.fn(async (id: string) => {
        const c = combates.get(id);
        return c ? structuredClone(c) : null;
      }),
      actualizarPorCombateId: vi.fn(async (id: string, upd: Record<string, unknown>) => {
        const actual = combates.get(id);
        if (!actual) {
          return null;
        }
        const nuevo: ICombate = { ...actual, ...(upd as Partial<ICombate>) };
        combates.set(id, nuevo);
        return structuredClone(nuevo);
      }),
    },
    eventoCombateRepository: {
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
      buscarPorCombateId: vi.fn(async (id: string) =>
        eventos.filter((e) => e.combate_id === id).map((e) => structuredClone(e))
      ),
    },
    m3Client: {
      obtenerAlineacion: vi.fn(async (jugadorId: string) => [crearRobot(`bot-${jugadorId}`)]),
    },
    estrategiaCombate: new EstrategiaCombateEstandar({ randomFn: () => 0.6 }),
  });

  return crearApp({ combateService });
}

describe('APIs HTTP de combate (31, 32, 33 y 34)', () => {
  it('GET /api/v1/arena reporta APIs 31-34 y 39 activas sin pendientes', async () => {
    const app = crearAppDePrueba();
    const res = await request(app).get('/api/v1/arena');

    expect(res.status).toBe(200);
    expect(res.body.rutas_activas).toHaveLength(5);
    expect(res.body.rutas_activas).toContain('POST /api/v1/arena/simulacion/rapida (API 39)');
    expect(res.body.rutas_pendientes).toEqual([]);
  });

  it('ejecuta el flujo completo 1v1: crear -> estado -> ejecutar-asalto -> finalizar', async () => {
    const app = crearAppDePrueba();

    // API 31: crear
    const resCrear = await request(app)
      .post('/api/v1/arena/combates/crear')
      .send({ combate_id: 'cmb-http-1', jugador_p1_id: 'player-1', jugador_p2_id: 'player-2' });

    expect(resCrear.status).toBe(201);
    expect(resCrear.body.combate_id).toBe('cmb-http-1');
    expect(resCrear.body.estado).toBe(EstadoCombate.EN_PROGRESO);

    // API 33: estado inicial
    const resEstadoInicial = await request(app).get('/api/v1/arena/combates/cmb-http-1/estado');
    expect(resEstadoInicial.status).toBe(200);
    expect(resEstadoInicial.body.asalto_actual).toBe(0);
    expect(resEstadoInicial.body.snapshots_hp.p1).toHaveLength(1);
    expect(resEstadoInicial.body.eventos).toEqual([]);

    // API 32: ejecutar asalto
    const resAsalto = await request(app)
      .post('/api/v1/arena/combates/ejecutar-asalto')
      .send({ combate_id: 'cmb-http-1' });

    expect(resAsalto.status).toBe(200);
    expect(typeof resAsalto.body.dano_p1).toBe('number');
    expect(typeof resAsalto.body.dano_p2).toBe('number');
    expect(typeof resAsalto.body.hp_restante_p1).toBe('number');
    expect(typeof resAsalto.body.hp_restante_p2).toBe('number');
    expect(Array.isArray(resAsalto.body.log)).toBe(true);
    expect(resAsalto.body.log.length).toBeGreaterThan(0);

    // API 34: validación obligatoria de coincidencia :id vs body.combate_id
    const resMismatch = await request(app)
      .post('/api/v1/arena/combates/cmb-http-1/finalizar')
      .send({ combate_id: 'cmb-distinto' });

    expect(resMismatch.status).toBe(400);
    expect(resMismatch.body.error).toBe('COMBATE_ID_NO_COINCIDE');

    // API 34: cierre correcto
    const resFinalizar = await request(app)
      .post('/api/v1/arena/combates/cmb-http-1/finalizar')
      .send({ combate_id: 'cmb-http-1' });

    expect(resFinalizar.status).toBe(200);
    expect(resFinalizar.body.estado).toBe(EstadoCombate.FINALIZADO);
    expect(['player-1', 'player-2']).toContain(resFinalizar.body.ganador_id);

    // Reintento posterior -> 409
    const resReintentoFin = await request(app)
      .post('/api/v1/arena/combates/cmb-http-1/finalizar')
      .send({ combate_id: 'cmb-http-1' });
    expect(resReintentoFin.status).toBe(409);

    const resReintentoAsalto = await request(app)
      .post('/api/v1/arena/combates/ejecutar-asalto')
      .send({ combate_id: 'cmb-http-1' });
    expect(resReintentoAsalto.status).toBe(409);
  });

  it('rechaza con 400 factores RNG o resultados enviados desde el cliente en API 32', async () => {
    const app = crearAppDePrueba();

    const payloadsProhibidos = [
      { combate_id: 'cmb-1', rng_golpe: 1.2 },
      { combate_id: 'cmb-1', rng_defensa: 0.3 },
      { combate_id: 'cmb-1', dano_p1: 999 },
      { combate_id: 'cmb-1', dano_p2: 1 },
      { combate_id: 'cmb-1', ganador_id: 'player-1' },
      { combate_id: 'cmb-1', resultado: 'KO' },
    ];

    for (const payload of payloadsProhibidos) {
      const res = await request(app).post('/api/v1/arena/combates/ejecutar-asalto').send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('RNG_CLIENTE_NO_PERMITIDO');
    }
  });

  it('responde 404 para combates inexistentes y 400 para JSON malformado', async () => {
    const app = crearAppDePrueba();

    expect((await request(app).get('/api/v1/arena/combates/no-existe/estado')).status).toBe(404);
    expect(
      (
        await request(app)
          .post('/api/v1/arena/combates/ejecutar-asalto')
          .send({ combate_id: 'no-existe' })
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post('/api/v1/arena/combates/no-existe/finalizar')
          .send({ combate_id: 'no-existe' })
      ).status
    ).toBe(404);

    const resJsonInvalido = await request(app)
      .post('/api/v1/arena/combates/crear')
      .set('Content-Type', 'application/json')
      .send('{json roto');
    expect(resJsonInvalido.status).toBe(400);
    expect(resJsonInvalido.body.error).toBe('INVALID_JSON');
  });
});
