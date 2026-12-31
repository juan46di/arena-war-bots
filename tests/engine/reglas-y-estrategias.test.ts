import { describe, expect, it } from 'vitest';
import { EstadoCombate, MotivoCierre, TipoPieza } from '../../src/domain/enums';
import {
  ContextoCombate,
  calcularDanoNeto,
  desempatarPorPorcentajeHP,
  estaPorDebajoUmbralKO,
  EstrategiaCombateEstandar,
  EstrategiaSimulacionRapida,
  obtenerRobotActivo,
} from '../../src/domain/engine';
import type { ISnapshotRobot } from '../../src/domain/types';

function crearRobotBase(overrides: Partial<ISnapshotRobot> & { robot_id: string }): ISnapshotRobot {
  return {
    nombre: overrides.robot_id,
    chasis: {
      pieza_id: `${overrides.robot_id}-ch`,
      tipo: TipoPieza.CHASIS,
      hp_max: 100,
      hp_actual: 100,
      defensa: 10,
      equipada: true,
      marcada_embargo: false,
    },
    armas: [
      {
        pieza_id: `${overrides.robot_id}-arm-1`,
        tipo: TipoPieza.ARMA,
        hp_max: 100,
        hp_actual: 100,
        dano: 30,
        equipada: true,
        marcada_embargo: false,
      },
    ],
    escudo: {
      pieza_id: `${overrides.robot_id}-esc`,
      tipo: TipoPieza.ESCUDO,
      hp_max: 100,
      hp_actual: 100,
      defensa: 10,
      equipada: true,
      marcada_embargo: false,
    },
    fuera_de_combate: false,
    ...overrides,
  };
}

function crearRandomSecuencial(valores: number[]): () => number {
  let idx = 0;
  return () => {
    const val = valores[idx % valores.length];
    idx += 1;
    return val;
  };
}

describe('Reglas de daño y umbral estricto < 25%', () => {
  it('aplica daño neto mínimo de 5 cuando la mitigación supera al daño bruto', () => {
    expect(calcularDanoNeto(10, 50)).toBe(5);
    expect(calcularDanoNeto(20, 17)).toBe(5);
    expect(calcularDanoNeto(20, 20)).toBe(5);
    expect(calcularDanoNeto(40, 10)).toBe(30);
  });

  it('evalúa umbral estricto < 25% (exactamente 25% NO activa KO ni embargo)', () => {
    expect(estaPorDebajoUmbralKO({ hp_actual: 25, hp_max: 100 })).toBe(false);
    expect(estaPorDebajoUmbralKO({ hp_actual: 24.9, hp_max: 100 })).toBe(true);
    expect(estaPorDebajoUmbralKO({ hp_actual: 50, hp_max: 200 })).toBe(false);
    expect(estaPorDebajoUmbralKO({ hp_actual: 49.99, hp_max: 200 })).toBe(true);
    expect(estaPorDebajoUmbralKO({ hp_actual: 0, hp_max: 100 })).toBe(true);
    expect(estaPorDebajoUmbralKO({ hp_actual: 10, hp_max: 0 })).toBe(true);
  });

  it('aplica desgaste exacto de escudo (0.5 * daño neto) y de cada arma equipada (0.2 * daño bruto)', () => {
    // Golpe = 1.0 (random = (1.0 - 0.5)/0.7 ≈ 0.7142857), Defensa = 0.3 (random = 0)
    const rGolpe1 = (1.0 - 0.5) / 0.7;
    const estrategia = new EstrategiaCombateEstandar({
      randomFn: crearRandomSecuencial([rGolpe1, 0, rGolpe1, 0]),
    });

    const p1 = crearRobotBase({
      robot_id: 'p1',
      armas: [
        {
          pieza_id: 'p1-a1',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 100,
          dano: 20,
          equipada: true,
        },
        {
          pieza_id: 'p1-a2',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 100,
          dano: 10,
          equipada: true,
        },
      ],
    });
    const p2 = crearRobotBase({ robot_id: 'p2' });

    const res = estrategia.ejecutarAsalto({
      asalto_num: 1,
      robots_p1: [p1],
      robots_p2: [p2],
      marcador: { p1: 0, p2: 0 },
    });

    // ataqueBase = 30, golpe = 1.0 -> danoBruto = 30
    // defensaBase = 20, defensa = 0.3 -> mitigacion = 6
    // danoNeto = 24
    expect(res.dano_p1).toBe(24);
    expect(res.dano_p2).toBe(24);
    expect(res.hp_restante_p1).toBe(76);
    expect(res.hp_restante_p2).toBe(76);
    expect(res.rng_golpe).toBeGreaterThanOrEqual(0.5);
    expect(res.rng_golpe).toBeLessThanOrEqual(1.2);
    expect(res.rng_defensa).toBeGreaterThanOrEqual(0.3);
    expect(res.rng_defensa).toBeLessThanOrEqual(1.0);

    // Desgaste escudo = round(24 * 0.5) = 12
    expect(res.robots_p2[0].escudo?.hp_actual).toBe(88);
    expect(res.robots_p1[0].escudo?.hp_actual).toBe(88);

    // Desgaste cada arma equipada = round(30 * 0.2) = 6
    expect(res.robots_p1[0].armas[0].hp_actual).toBe(94);
    expect(res.robots_p1[0].armas[1].hp_actual).toBe(94);

    // No muta los objetos de entrada
    expect(p1.chasis.hp_actual).toBe(100);
    expect(p2.escudo?.hp_actual).toBe(100);
    expect(p1.armas[0].hp_actual).toBe(100);
    expect(res.log.length).toBeGreaterThan(0);
  });

  it('mantiene chasis y accesorios operativos en exactamente 25% y embarga/desequipa en < 25%', () => {
    // Golpe = 0.5 (random = 0), Defensa = 1.0 (random = 1) -> mitigación alta -> daño neto mínimo = 5
    const estrategia = new EstrategiaCombateEstandar({
      randomFn: crearRandomSecuencial([0, 1, 0, 1]),
    });

    // P1: chasis 30 -> recibe 5 -> 25 exacto (25%) -> NO KO
    // P1 escudo: 28 -> desgaste round(5*0.5)=3 -> 25 exacto (25%) -> sigue equipado
    // P1 arma (dano 10): bruto 5 -> desgaste round(5*0.2)=1 -> 26 -> 25 exacto (25%) -> sigue equipada
    const p1Exacto25 = crearRobotBase({
      robot_id: 'p1-exacto',
      chasis: {
        pieza_id: 'p1-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 100,
        hp_actual: 30,
        defensa: 50,
        equipada: true,
      },
      armas: [
        {
          pieza_id: 'p1-arma',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 26,
          dano: 10,
          equipada: true,
        },
      ],
      escudo: {
        pieza_id: 'p1-esc',
        tipo: TipoPieza.ESCUDO,
        hp_max: 100,
        hp_actual: 28,
        defensa: 50,
        equipada: true,
      },
    });

    // P2: chasis 29.9 -> recibe 5 -> 24.9 (24.9%) -> KO y embargo
    // P2 escudo: 27.9 -> desgaste 3 -> 24.9 -> desequipado y embargo
    // P2 arma: 25.9 -> desgaste 1 -> 24.9 -> desequipada y embargo
    const p2Debajo25 = crearRobotBase({
      robot_id: 'p2-bajo',
      chasis: {
        pieza_id: 'p2-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 100,
        hp_actual: 29.9,
        defensa: 50,
        equipada: true,
      },
      armas: [
        {
          pieza_id: 'p2-arma',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 25.9,
          dano: 10,
          equipada: true,
        },
      ],
      escudo: {
        pieza_id: 'p2-esc',
        tipo: TipoPieza.ESCUDO,
        hp_max: 100,
        hp_actual: 27.9,
        defensa: 50,
        equipada: true,
      },
    });

    const res = estrategia.ejecutarAsalto({
      asalto_num: 1,
      robots_p1: [p1Exacto25],
      robots_p2: [p2Debajo25],
      marcador: { p1: 0, p2: 0 },
    });

    expect(res.dano_p1).toBe(5);
    expect(res.dano_p2).toBe(5);

    // P1 exactamente en 25% NO se embarga ni cae KO
    expect(res.ko_p1).toBe(false);
    expect(res.robots_p1[0].chasis.hp_actual).toBe(25);
    expect(res.robots_p1[0].fuera_de_combate).toBe(false);
    expect(res.robots_p1[0].chasis.marcada_embargo).toBeUndefined();
    expect(res.robots_p1[0].escudo?.equipada).toBe(true);
    expect(res.robots_p1[0].armas[0].equipada).toBe(true);
    expect(res.piezas_embargadas_p1).toEqual([]);

    // P2 en 24.9% SÍ cae KO y embarga chasis + accesorios
    expect(res.ko_p2).toBe(true);
    expect(res.robots_p2[0].chasis.hp_actual).toBeCloseTo(24.9, 5);
    expect(res.robots_p2[0].fuera_de_combate).toBe(true);
    expect(res.robots_p2[0].chasis.marcada_embargo).toBe(true);
    expect(res.robots_p2[0].escudo?.equipada).toBe(false);
    expect(res.robots_p2[0].escudo?.marcada_embargo).toBe(true);
    expect(res.robots_p2[0].armas[0].equipada).toBe(false);
    expect(res.robots_p2[0].armas[0].marcada_embargo).toBe(true);
    expect(res.piezas_embargadas_p2).toEqual(['p2-esc', 'p2-arma', 'p2-ch']);
    expect(res.ganador_asalto).toBe('p1');
  });

  it('accesorio desequipado en asalto 1 deja de aportar ataque y defensa en asalto 2', () => {
    const rGolpe1 = (1.0 - 0.5) / 0.7;
    const estrategia = new EstrategiaCombateEstandar({
      randomFn: crearRandomSecuencial([rGolpe1, 0, rGolpe1, 0, rGolpe1, 0, rGolpe1, 0]),
    });

    const p1 = crearRobotBase({
      robot_id: 'p1',
      chasis: {
        pieza_id: 'p1-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 500,
        hp_actual: 500,
        defensa: 0,
        equipada: true,
      },
      armas: [
        {
          pieza_id: 'p1-fragil',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 26, // Tras 100*0.2=20 desgaste -> cae a 6 (< 25%)
          dano: 100,
          equipada: true,
        },
        {
          pieza_id: 'p1-estable',
          tipo: TipoPieza.ARMA,
          hp_max: 100,
          hp_actual: 100,
          dano: 20,
          equipada: true,
        },
      ],
      escudo: {
        pieza_id: 'p1-esc',
        tipo: TipoPieza.ESCUDO,
        hp_max: 100,
        hp_actual: 26, // Se romperá en asalto 1
        defensa: 50,
        equipada: true,
      },
    });
    const p2 = crearRobotBase({
      robot_id: 'p2',
      chasis: {
        pieza_id: 'p2-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 500,
        hp_actual: 500,
        defensa: 0,
        equipada: true,
      },
      armas: [
        {
          pieza_id: 'p2-a',
          tipo: TipoPieza.ARMA,
          hp_max: 200,
          hp_actual: 200,
          dano: 40,
          equipada: true,
        },
      ],
      escudo: null,
    });

    const a1 = estrategia.ejecutarAsalto({
      asalto_num: 1,
      robots_p1: [p1],
      robots_p2: [p2],
      marcador: { p1: 0, p2: 0 },
    });

    expect(a1.dano_p1).toBe(120); // 100 + 20
    expect(a1.robots_p1[0].armas[0].equipada).toBe(false);
    expect(a1.robots_p1[0].escudo?.equipada).toBe(false);

    const a2 = estrategia.ejecutarAsalto({
      asalto_num: 2,
      robots_p1: a1.robots_p1,
      robots_p2: a1.robots_p2,
      marcador: a1.marcador,
    });

    // En asalto 2 solo aporta el arma estable (20), y P2 ignora escudo roto de P1 (defensa 0)
    expect(a2.dano_p1).toBe(20);
    expect(a2.dano_p2).toBe(40);
  });
});

describe('Reglas Best of 3, relevo y patrón Strategy', () => {
  it('cierra por PUNTOS al llegar a 2 victorias y por KO cuando no quedan robots operativos', () => {
    const estrategia = new EstrategiaCombateEstandar();
    const p1 = crearRobotBase({ robot_id: 'p1' });
    const p2 = crearRobotBase({ robot_id: 'p2' });

    const porPuntos = estrategia.evaluarResultadoCombate({
      asalto_actual: 2,
      marcador: { p1: 2, p2: 0 },
      robots_p1: [p1],
      robots_p2: [p2],
    });
    expect(porPuntos).toEqual({
      estado: EstadoCombate.FINALIZADO,
      ganador: 'p1',
      perdedor: 'p2',
      motivo: MotivoCierre.PUNTOS,
      marcador: { p1: 2, p2: 0 },
      asaltos_jugados: 2,
    });

    const p2Caido = crearRobotBase({ robot_id: 'p2', fuera_de_combate: true });
    const porKO = estrategia.evaluarResultadoCombate({
      asalto_actual: 1,
      marcador: { p1: 1, p2: 0 },
      robots_p1: [p1],
      robots_p2: [p2Caido],
    });
    expect(porKO?.motivo).toBe(MotivoCierre.KO);
    expect(porKO?.ganador).toBe('p1');
  });

  it('releva automáticamente al siguiente robot operativo cuando cae el primero', () => {
    const caido = crearRobotBase({ robot_id: 'bot-1', fuera_de_combate: true });
    const reserva = crearRobotBase({ robot_id: 'bot-2' });

    expect(obtenerRobotActivo([caido, reserva])?.robot_id).toBe('bot-2');
    expect(obtenerRobotActivo([caido])).toBeNull();
  });

  it('desempata tras 3 asaltos empatados por mayor porcentaje de HP restante', () => {
    const estrategia = new EstrategiaCombateEstandar();
    const p1 = crearRobotBase({
      robot_id: 'p1',
      chasis: {
        pieza_id: 'p1-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 200,
        hp_actual: 100, // 50%
        equipada: true,
      },
    });
    const p2 = crearRobotBase({
      robot_id: 'p2',
      chasis: {
        pieza_id: 'p2-ch',
        tipo: TipoPieza.CHASIS,
        hp_max: 100,
        hp_actual: 60, // 60%
        equipada: true,
      },
    });

    expect(desempatarPorPorcentajeHP(p1, p2)).toBe('p2');
    const cierre = estrategia.evaluarResultadoCombate({
      asalto_actual: 3,
      marcador: { p1: 1, p2: 1 },
      robots_p1: [p1],
      robots_p2: [p2],
    });
    expect(cierre?.ganador).toBe('p2');
    expect(cierre?.motivo).toBe(MotivoCierre.PUNTOS);
  });

  it('permite intercambiar EstrategiaCombateEstandar y EstrategiaSimulacionRapida vía ContextoCombate', () => {
    const estandar = new EstrategiaCombateEstandar({ randomFn: () => 0.5 });
    const rapida = new EstrategiaSimulacionRapida({ randomFn: () => 0.5 });
    const contexto = new ContextoCombate(estandar);

    const p1 = crearRobotBase({ robot_id: 'p1' });
    const p2 = crearRobotBase({ robot_id: 'p2' });

    const r1 = contexto.ejecutarAsalto({
      asalto_num: 1,
      robots_p1: [p1],
      robots_p2: [p2],
      marcador: { p1: 0, p2: 0 },
    });
    expect(contexto.obtenerEstrategia().nombre).toBe('ESTANDAR');
    expect(r1.log.length).toBeGreaterThan(0);

    contexto.establecerEstrategia(rapida);
    const r2 = contexto.ejecutarAsalto({
      asalto_num: 1,
      robots_p1: [p1],
      robots_p2: [p2],
      marcador: { p1: 0, p2: 0 },
    });
    expect(contexto.obtenerEstrategia().nombre).toBe('SIMULACION_RAPIDA');
    expect(r2.log).toEqual([]);
    expect(r2.dano_p1).toBe(r1.dano_p1);
    expect(r2.dano_p2).toBe(r1.dano_p2);
  });
});
