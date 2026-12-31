import { describe, expect, it } from 'vitest';
import {
  EstadoCombate,
  EstadoLiquidacion,
  EstadoSuscripcion,
  EventoWebhook,
  MotivoCierre,
  TipoPieza,
} from '../../src/domain/enums';
import {
  CombateModel,
  CombateSchema,
  EventoCombateModel,
  EventoCombateSchema,
  LiquidacionModel,
  LiquidacionSchema,
  SuscripcionModel,
  SuscripcionSchema,
} from '../../src/infrastructure/database/models';

describe('Enums de dominio', () => {
  it('expone exactamente los valores esperados para todos los enums', () => {
    expect(EstadoCombate).toEqual({
      EN_PROGRESO: 'EN_PROGRESO',
      FINALIZADO: 'FINALIZADO',
    });
    expect(MotivoCierre).toEqual({
      KO: 'KO',
      PUNTOS: 'PUNTOS',
    });
    expect(EstadoLiquidacion).toEqual({
      PENDIENTE: 'PENDIENTE',
      COMPLETADA: 'COMPLETADA',
      ERROR: 'ERROR',
    });
    expect(TipoPieza).toEqual({
      CHASIS: 'CHASIS',
      ARMA: 'ARMA',
      ESCUDO: 'ESCUDO',
    });
    expect(EventoWebhook).toEqual({
      FIN_DE_PELEA: 'FIN_DE_PELEA',
      EMBARGO: 'EMBARGO',
    });
    expect(EstadoSuscripcion).toEqual({
      ACTIVA: 'ACTIVA',
    });
  });
});

describe('Esquemas, defaults e índices Mongoose', () => {
  it('CombateModel aplica defaults, valida IDs string y declara índices requeridos', () => {
    const doc = new CombateModel({
      combate_id: 'cmb-001',
      jugador_p1_id: 'player-1',
      jugador_p2_id: 'player-2',
      robots_p1: [
        {
          robot_id: 'bot-p1',
          chasis: {
            pieza_id: 'ch-1',
            tipo: TipoPieza.CHASIS,
            hp_max: 100,
            hp_actual: 100,
            equipada: true,
          },
          armas: [],
        },
      ],
      robots_p2: [],
    });

    expect(doc.validateSync()).toBeUndefined();
    expect(doc.estado).toBe(EstadoCombate.EN_PROGRESO);
    expect(doc.asalto_actual).toBe(0);
    expect(doc.marcador.p1).toBe(0);
    expect(doc.marcador.p2).toBe(0);
    expect(typeof doc.jugador_p1_id).toBe('string');
    expect(typeof doc.jugador_p2_id).toBe('string');
    expect(typeof doc.combate_id).toBe('string');

    const indices = CombateSchema.indexes();
    expect(indices).toContainEqual([
      { combate_id: 1 },
      expect.objectContaining({ unique: true }),
    ]);
    expect(indices).toContainEqual([{ jugador_p1_id: 1, iniciado_en: 1 }, expect.any(Object)]);
    expect(indices).toContainEqual([{ jugador_p2_id: 1, iniciado_en: 1 }, expect.any(Object)]);
  });

  it('CombateModel falla validación sin campos obligatorios', () => {
    const doc = new CombateModel({});
    const error = doc.validateSync();
    expect(error).toBeDefined();
    expect(error?.errors.combate_id).toBeDefined();
    expect(error?.errors.jugador_p1_id).toBeDefined();
    expect(error?.errors.jugador_p2_id).toBeDefined();
  });

  it('EventoCombateModel valida campos y declara índice compuesto', () => {
    const doc = new EventoCombateModel({
      combate_id: 'cmb-001',
      asalto_num: 1,
      tipo_accion: 'ASALTO',
      dano_p1: 18,
      dano_p2: 12,
      hp_restante_p1: 88,
      hp_restante_p2: 82,
      rng_golpe: 0.95,
      rng_defensa: 0.6,
    });

    expect(doc.validateSync()).toBeUndefined();
    const indices = EventoCombateSchema.indexes();
    expect(indices).toContainEqual([
      { combate_id: 1, asalto_num: 1, creado_en: 1 },
      expect.any(Object),
    ]);
  });

  it('LiquidacionModel aplica premios 300/100, estado PENDIENTE e índice único en combate_id', () => {
    const doc = new LiquidacionModel({
      combate_id: 'cmb-001',
      ganador_id: 'player-1',
      perdedor_id: 'player-2',
    });

    expect(doc.validateSync()).toBeUndefined();
    expect(doc.premio_ganador).toBe(300);
    expect(doc.premio_participante).toBe(100);
    expect(doc.estado).toBe(EstadoLiquidacion.PENDIENTE);

    const indices = LiquidacionSchema.indexes();
    expect(indices).toContainEqual([
      { combate_id: 1 },
      expect.objectContaining({ unique: true }),
    ]);
  });

  it('SuscripcionModel aplica estado ACTIVA y declara índices requeridos', () => {
    const doc = new SuscripcionModel({
      suscripcion_id: 'sub-001',
      modulo_suscriptor: 'M2',
      callback_url: 'http://m2.local/webhook',
      eventos: [EventoWebhook.FIN_DE_PELEA, EventoWebhook.EMBARGO],
    });

    expect(doc.validateSync()).toBeUndefined();
    expect(doc.estado).toBe(EstadoSuscripcion.ACTIVA);

    const indices = SuscripcionSchema.indexes();
    expect(indices).toContainEqual([
      { suscripcion_id: 1 },
      expect.objectContaining({ unique: true }),
    ]);
    expect(indices).toContainEqual([
      { modulo_suscriptor: 1, callback_url: 1 },
      expect.any(Object),
    ]);
  });
});
