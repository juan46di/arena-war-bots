import type { Model } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { EstadoCombate, EstadoSuscripcion, EventoWebhook } from '../../src/domain/enums';
import type {
  ICombate,
  IEventoCombate,
  ILiquidacion,
  ISuscripcion,
} from '../../src/domain/types';
import {
  CombateRepository,
  EventoCombateRepository,
  LiquidacionRepository,
  SuscripcionRepository,
} from '../../src/infrastructure/database/repositories';

function crearChainMock<T>(resultado: T) {
  const chain = {
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(resultado),
  };
  return chain;
}

describe('RepositorioBase<T> y repositorios concretos', () => {
  it('CombateRepository delega CRUD y búsquedas específicas al modelo Mongoose', async () => {
    const combateMock: ICombate = {
      combate_id: 'cmb-100',
      jugador_p1_id: 'p1',
      jugador_p2_id: 'p2',
      robots_p1: [],
      robots_p2: [],
      estado: EstadoCombate.EN_PROGRESO,
      asalto_actual: 0,
      marcador: { p1: 0, p2: 0 },
      iniciado_en: new Date(),
    };

    const findOneChain = crearChainMock(combateMock);
    const findChain = crearChainMock([combateMock]);
    const updateChain = crearChainMock({ ...combateMock, asalto_actual: 1 });
    const deleteChain = crearChainMock(combateMock);
    const countExec = vi.fn().mockResolvedValue(1);

    const modelMock = {
      create: vi.fn().mockResolvedValue({ toObject: () => combateMock }),
      findOne: vi.fn().mockReturnValue(findOneChain),
      find: vi.fn().mockReturnValue(findChain),
      findOneAndUpdate: vi.fn().mockReturnValue(updateChain),
      findOneAndDelete: vi.fn().mockReturnValue(deleteChain),
      countDocuments: vi.fn().mockReturnValue({ exec: countExec }),
    } as unknown as Model<ICombate>;

    const repo = new CombateRepository(modelMock);

    expect(await repo.crear(combateMock)).toEqual(combateMock);
    expect(await repo.buscarPorCombateId('cmb-100')).toEqual(combateMock);
    expect(modelMock.findOne).toHaveBeenCalledWith({ combate_id: 'cmb-100' });

    expect(await repo.buscarPorJugador('p1')).toEqual([combateMock]);
    expect(modelMock.find).toHaveBeenCalledWith({
      $or: [{ jugador_p1_id: 'p1' }, { jugador_p2_id: 'p1' }],
    });
    expect(findChain.sort).toHaveBeenCalledWith({ iniciado_en: -1 });

    const actualizado = await repo.actualizarPorCombateId('cmb-100', { asalto_actual: 1 });
    expect(actualizado?.asalto_actual).toBe(1);

    expect(await repo.eliminarUno({ combate_id: 'cmb-100' })).toEqual(combateMock);
    expect(await repo.contar({ estado: EstadoCombate.EN_PROGRESO })).toBe(1);
  });

  it('EventoCombateRepository ordena por asalto_num y creado_en', async () => {
    const findChain = crearChainMock<IEventoCombate[]>([]);
    const modelMock = {
      find: vi.fn().mockReturnValue(findChain),
    } as unknown as Model<IEventoCombate>;

    const repo = new EventoCombateRepository(modelMock);
    await repo.buscarPorCombateId('cmb-100');

    expect(modelMock.find).toHaveBeenCalledWith({ combate_id: 'cmb-100' });
    expect(findChain.sort).toHaveBeenCalledWith({ asalto_num: 1, creado_en: 1 });
  });

  it('LiquidacionRepository busca por combate_id', async () => {
    const findOneChain = crearChainMock<ILiquidacion | null>(null);
    const modelMock = {
      findOne: vi.fn().mockReturnValue(findOneChain),
    } as unknown as Model<ILiquidacion>;

    const repo = new LiquidacionRepository(modelMock);
    await repo.buscarPorCombateId('cmb-100');

    expect(modelMock.findOne).toHaveBeenCalledWith({ combate_id: 'cmb-100' });
  });

  it('SuscripcionRepository filtra suscripciones ACTIVAS por evento', async () => {
    const findChain = crearChainMock<ISuscripcion[]>([]);
    const modelMock = {
      find: vi.fn().mockReturnValue(findChain),
    } as unknown as Model<ISuscripcion>;

    const repo = new SuscripcionRepository(modelMock);
    await repo.buscarActivasPorEvento(EventoWebhook.FIN_DE_PELEA);

    expect(modelMock.find).toHaveBeenCalledWith({
      estado: EstadoSuscripcion.ACTIVA,
      eventos: EventoWebhook.FIN_DE_PELEA,
    });
  });
});
