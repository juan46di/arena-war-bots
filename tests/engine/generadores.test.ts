import { describe, expect, it } from 'vitest';
import { TipoPieza } from '../../src/domain/enums';
import {
  EstrategiaCombateEstandar,
  EstrategiaSimulacionRapida,
  pasosCombateGen,
  simuladorCombatesGen,
  type IStatsRobotSimulacion,
} from '../../src/domain/engine';
import type { ISnapshotRobot } from '../../src/domain/types';

function crearSnapshot(id: string, hp = 150, dano = 35): ISnapshotRobot {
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
      defensa: 10,
      equipada: true,
    },
    fuera_de_combate: false,
  };
}

describe('Generadores de combate y simulación rápida', () => {
  it('pasosCombateGen avanza perezosamente asalto por asalto y termina entre 1 y 3 asaltos', () => {
    const p1 = crearSnapshot('p1');
    const p2 = crearSnapshot('p2');
    const estrategia = new EstrategiaCombateEstandar({ randomFn: () => 0.6 });
    const gen = pasosCombateGen([p1], [p2], estrategia);

    let asaltos = 0;
    let paso = gen.next();
    while (!paso.done) {
      asaltos += 1;
      expect(paso.value.asalto_num).toBe(asaltos);
      paso = gen.next();
    }

    expect(asaltos).toBeGreaterThanOrEqual(1);
    expect(asaltos).toBeLessThanOrEqual(3);
    expect(paso.value.asaltos_jugados).toBe(asaltos);
    expect(['p1', 'p2']).toContain(paso.value.ganador);

    // No muta los snapshots originales
    expect(p1.chasis.hp_actual).toBe(150);
    expect(p2.chasis.hp_actual).toBe(150);
  });

  it('simuladorCombatesGen produce 100 combates perezosamente sin mutar entradas ni acumular daño', () => {
    const robotA = crearSnapshot('alpha', 120, 45);
    const robotB = crearSnapshot('beta', 120, 30);

    const gen = simuladorCombatesGen(robotA, robotB, 100);
    const primero = gen.next();
    expect(primero.done).toBe(false);
    expect(primero.value?.numero_combate).toBe(1);

    // Los originales siguen intactos tras el primer combate
    expect(robotA.chasis.hp_actual).toBe(120);
    expect(robotB.chasis.hp_actual).toBe(120);
    expect(robotA.armas[0].hp_actual).toBe(100);

    const resultados = [primero.value!];
    for (const r of gen) {
      resultados.push(r);
    }

    expect(resultados).toHaveLength(100);
    expect(resultados[99].numero_combate).toBe(100);
    expect(robotA.chasis.hp_actual).toBe(120);
    expect(robotB.chasis.hp_actual).toBe(120);
  });

  it('valida que n sea un entero >= 1', () => {
    const a: IStatsRobotSimulacion = { hp: 100, dano: 20, defensa: 5 };
    const b: IStatsRobotSimulacion = { hp: 100, dano: 20, defensa: 5 };

    expect(() => simuladorCombatesGen(a, b, 0).next()).toThrow();
    expect(() => simuladorCombatesGen(a, b, 2.5).next()).toThrow();
  });

  it('EstrategiaSimulacionRapida.ejecutarSimulacion devuelve resumen coherente en memoria', () => {
    const rapida = new EstrategiaSimulacionRapida();
    const statsA: IStatsRobotSimulacion = {
      nombre: 'Titan',
      hp: 180,
      dano: 55,
      defensa: 18,
      escudo_hp: 100,
      escudo_defensa: 12,
    };
    const statsB: IStatsRobotSimulacion = {
      nombre: 'Scout',
      hp: 100,
      dano: 20,
      defensa: 5,
    };

    const resumen = rapida.ejecutarSimulacion(statsA, statsB, 100);

    expect(resumen.total_combates).toBe(100);
    expect(resumen.victorias_a + resumen.victorias_b).toBe(100);
    expect(resumen.winrate_a + resumen.winrate_b).toBeCloseTo(100, 1);
    expect(resumen.promedio_asaltos).toBeGreaterThanOrEqual(1);
    expect(resumen.promedio_asaltos).toBeLessThanOrEqual(3);
    expect(resumen.winrate_a).toBeGreaterThan(resumen.winrate_b);
  });
});
