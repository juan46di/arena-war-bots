import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SimulacionService } from '../../src/application/services/SimulacionService';
import { TipoPieza } from '../../src/domain/enums';
import type { ISnapshotRobot } from '../../src/domain/types';
import {
  CombateModel,
  EventoCombateModel,
  LiquidacionModel,
} from '../../src/infrastructure/database/models';
import { crearApp } from '../../src/interfaces/http/app';

function crearSnapshot(id: string, hp = 140, dano = 35): ISnapshotRobot {
  return {
    robot_id: id,
    nombre: id,
    chasis: {
      pieza_id: `${id}-ch`,
      tipo: TipoPieza.CHASIS,
      hp_max: hp,
      hp_actual: hp,
      defensa: 10,
      equipada: true,
    },
    armas: [
      {
        pieza_id: `${id}-arm`,
        tipo: TipoPieza.ARMA,
        hp_max: 100,
        hp_actual: 100,
        dano,
        equipada: true,
      },
    ],
    escudo: {
      pieza_id: `${id}-esc`,
      tipo: TipoPieza.ESCUDO,
      hp_max: 100,
      hp_actual: 100,
      defensa: 8,
      equipada: true,
    },
    fuera_de_combate: false,
  };
}

describe('SimulacionService (API 39)', () => {
  it('ejecuta 100 combates por defecto con stats simplificados sin persistir en BD', () => {
    const service = new SimulacionService();
    const resultado = service.simularRapida({
      stats_robot_a: {
        nombre: 'Titan',
        hp: 180,
        dano: 50,
        defensa: 15,
        escudo_hp: 100,
        escudo_defensa: 10,
      },
      stats_robot_b: {
        nombre: 'Scout',
        hp: 100,
        dano: 25,
        defensa: 5,
      },
    });

    expect(resultado.total_combates).toBe(100);
    expect(resultado.victorias_a + resultado.victorias_b).toBe(100);
    expect(resultado.winrate_a + resultado.winrate_b).toBeCloseTo(100, 1);
    expect(resultado.promedio_asaltos).toBeGreaterThanOrEqual(1);
    expect(resultado.promedio_asaltos).toBeLessThanOrEqual(3);
    expect(resultado.persistido_en_bd).toBe(false);
    expect(resultado.duracion_ms).toBeGreaterThanOrEqual(0);
  });

  it('soporta ISnapshotRobot completos sin mutar los objetos de entrada', () => {
    const service = new SimulacionService();
    const robotA = crearSnapshot('alpha', 150, 40);
    const robotB = crearSnapshot('beta', 150, 35);

    const resultado = service.simularRapida({
      stats_robot_a: robotA,
      stats_robot_b: robotB,
      cantidad: 50,
    });

    expect(resultado.total_combates).toBe(50);
    expect(resultado.persistido_en_bd).toBe(false);
    expect(robotA.chasis.hp_actual).toBe(150);
    expect(robotB.chasis.hp_actual).toBe(150);
    expect(robotA.armas[0].hp_actual).toBe(100);
  });

  it('valida stats inválidos y cantidad fuera de [1, 1000]', () => {
    const service = new SimulacionService();

    expect(() =>
      service.simularRapida({
        stats_robot_a: { hp: 0, dano: 20, defensa: 5 },
        stats_robot_b: { hp: 100, dano: 20, defensa: 5 },
      })
    ).toThrowError(/hp/);

    expect(() =>
      service.simularRapida({
        stats_robot_a: { hp: 100, dano: -5, defensa: 5 },
        stats_robot_b: { hp: 100, dano: 20, defensa: 5 },
      })
    ).toThrowError(/dano/);

    const snapshotKO = crearSnapshot('ko-bot');
    snapshotKO.chasis.hp_actual = 20; // < 25% de 140
    expect(() =>
      service.simularRapida({
        stats_robot_a: snapshotKO,
        stats_robot_b: crearSnapshot('ok-bot'),
      })
    ).toThrowError(/25%/);

    expect(() =>
      service.simularRapida({
        stats_robot_a: { hp: 100, dano: 20, defensa: 5 },
        stats_robot_b: { hp: 100, dano: 20, defensa: 5 },
        cantidad: 0,
      })
    ).toThrowError(/cantidad/);

    expect(() =>
      service.simularRapida({
        stats_robot_a: { hp: 100, dano: 20, defensa: 5 },
        stats_robot_b: { hp: 100, dano: 20, defensa: 5 },
        cantidad: 1001,
      })
    ).toThrowError(/cantidad/);
  });
});

describe('HTTP POST /api/v1/arena/simulacion/rapida (API 39)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('responde 200 en < 500 ms con 0 escrituras en MongoDB/Mongoose', async () => {
    const spyCombate = vi.spyOn(CombateModel, 'create');
    const spyEvento = vi.spyOn(EventoCombateModel, 'create');
    const spyLiquidacion = vi.spyOn(LiquidacionModel, 'create');

    expect(mongoose.connection.readyState).toBe(0);

    const app = crearApp();
    const inicio = performance.now();
    const res = await request(app)
      .post('/api/v1/arena/simulacion/rapida')
      .send({
        stats_robot_a: { nombre: 'A', hp: 150, dano: 40, defensa: 12 },
        stats_robot_b: { nombre: 'B', hp: 150, dano: 38, defensa: 10 },
      });
    const elapsed = performance.now() - inicio;

    expect(res.status).toBe(200);
    expect(res.body.total_combates).toBe(100);
    expect(res.body.persistido_en_bd).toBe(false);
    expect(typeof res.body.winrate_a).toBe('number');
    expect(typeof res.body.winrate_b).toBe('number');
    expect(typeof res.body.promedio_asaltos).toBe('number');
    expect(res.body.winrate_a + res.body.winrate_b).toBeCloseTo(100, 1);
    expect(elapsed).toBeLessThan(500);

    expect(spyCombate).not.toHaveBeenCalled();
    expect(spyEvento).not.toHaveBeenCalled();
    expect(spyLiquidacion).not.toHaveBeenCalled();
  });

  it('rechaza con 400 RNG o resultados enviados desde el cliente', async () => {
    const app = crearApp();
    const base = {
      stats_robot_a: { hp: 100, dano: 20, defensa: 5 },
      stats_robot_b: { hp: 100, dano: 20, defensa: 5 },
    };

    for (const extra of [{ rng_golpe: 1.1 }, { rng_defensa: 0.4 }, { winrate_a: 100 }]) {
      const res = await request(app)
        .post('/api/v1/arena/simulacion/rapida')
        .send({ ...base, ...extra });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('RNG_CLIENTE_NO_PERMITIDO');
    }
  });

  it('rechaza con 400 cuando falta stats_robot_a o stats_robot_b', async () => {
    const app = crearApp();

    const sinB = await request(app)
      .post('/api/v1/arena/simulacion/rapida')
      .send({ stats_robot_a: { hp: 100, dano: 20, defensa: 5 } });
    expect(sinB.status).toBe(400);
    expect(sinB.body.error).toBe('STATS_ROBOT_INVALIDOS');

    const sinA = await request(app)
      .post('/api/v1/arena/simulacion/rapida')
      .send({ stats_robot_b: { hp: 100, dano: 20, defensa: 5 } });
    expect(sinA.status).toBe(400);
    expect(sinA.body.error).toBe('STATS_ROBOT_INVALIDOS');
  });
});
