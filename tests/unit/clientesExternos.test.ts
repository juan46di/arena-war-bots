import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfiguracionApp } from '../../src/config/ConfiguracionApp';
import { ClienteHttp, generarIntentos } from '../../src/infrastructure/clients/ClienteHttp';
import {
  ClienteExternoFactory,
  HttpClienteExternoFactory,
  MockClienteExternoFactory,
} from '../../src/infrastructure/clients/ClienteExternoFactory';
import { M2HttpClient, M2MockClient } from '../../src/infrastructure/clients/M2Client';
import { M3HttpClientExtendido, M3MockClient } from '../../src/infrastructure/clients/M3ExtendedClient';

describe('ClienteHttp y generarIntentos', () => {
  it('generarIntentos produce la secuencia finita de 1 hasta maxIntentos', () => {
    expect([...generarIntentos(3)]).toEqual([1, 2, 3]);
    expect([...generarIntentos(0)]).toEqual([1]);
  });

  it('reintenta ante fallos 5xx y resuelve cuando un intento posterior tiene éxito', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ recepcion_id: 'rec-1', estado: 'TASADO' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const cliente = new ClienteHttp<{ robot_id: string }, { recepcion_id: string; estado: string }>(
      'http://localhost:3002',
      3,
      2000,
      fetchMock
    );

    const respuesta = await cliente.post('/api/v1/chatarreria/recepcion-desecho', {
      robot_id: 'r-1',
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(respuesta.ok).toBe(true);
    expect(respuesta.data.recepcion_id).toBe('rec-1');
  });

  it('no reintenta ante un error 4xx del cliente', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 400 }));

    const cliente = new ClienteHttp('http://localhost:3002', 3, 2000, fetchMock);

    await expect(cliente.get('/api/v1/test')).rejects.toThrow(/Error HTTP 400/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Mocks locales de M2 y M3', () => {
  it('M2MockClient registra la recepción y devuelve estado TASADO', async () => {
    const m2 = new M2MockClient();

    const res = await m2.enviarDesecho({
      robot_id: 'robot-1',
      hp_restante: 15,
      piezas_embargadas: [
        { pieza_instancia_id: 'p-1', tipo: 'CHASIS', hp_restante: 15 },
      ],
    });

    expect(res.estado).toBe('TASADO');
    expect(res.recepcion_id).toBe('mock-m2-rec-1');
    expect(m2.recepciones).toHaveLength(1);
  });

  it('M3MockClient entrega alineación, actualiza saldo y registra embargos', async () => {
    const m3 = new M3MockClient();

    const alineacion = await m3.obtenerAlineacion('jug-1');
    expect(alineacion).toHaveLength(1);
    expect(alineacion[0].chasis.hp_actual).toBe(100);

    const debito = await m3.actualizarSaldo('jug-1', {
      monto: 200,
      operacion: 'DEBITO',
      concepto: 'Inscripción',
    });
    expect(debito.saldo_anterior).toBe(1000);
    expect(debito.nuevo_saldo).toBe(800);

    const embargo = await m3.embargarPiezas('jug-1', {
      piezas_confiscadas_ids: ['p-1', 'p-2'],
      motivo: 'EMBARGO',
    });
    expect(embargo.inventario_actualizado).toBe(true);
    expect(embargo.removidas).toEqual(['p-1', 'p-2']);
  });
});

describe('ClienteExternoFactory (Factory Method)', () => {
  const originalUseMocks = process.env.USE_MOCKS;

  afterEach(() => {
    if (originalUseMocks === undefined) {
      delete process.env.USE_MOCKS;
    } else {
      process.env.USE_MOCKS = originalUseMocks;
    }
    ConfiguracionApp.reiniciarInstancia();
  });

  it('devuelve MockClienteExternoFactory cuando USE_MOCKS=true', () => {
    process.env.USE_MOCKS = 'true';
    ConfiguracionApp.reiniciarInstancia();

    const factory = ClienteExternoFactory.obtenerFactory();
    const { m2, m3 } = factory.crearTodos();

    expect(factory).toBeInstanceOf(MockClienteExternoFactory);
    expect(m2).toBeInstanceOf(M2MockClient);
    expect(m3).toBeInstanceOf(M3MockClient);
  });

  it('devuelve HttpClienteExternoFactory cuando USE_MOCKS=false', () => {
    process.env.USE_MOCKS = 'false';
    ConfiguracionApp.reiniciarInstancia();

    const factory = ClienteExternoFactory.obtenerFactory();
    const { m2, m3 } = factory.crearTodos();

    expect(factory).toBeInstanceOf(HttpClienteExternoFactory);
    expect(m2).toBeInstanceOf(M2HttpClient);
    expect(m3).toBeInstanceOf(M3HttpClientExtendido);
  });
});