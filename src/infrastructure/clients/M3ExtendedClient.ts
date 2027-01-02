import { ConfiguracionApp } from '../../config/ConfiguracionApp';
import { TipoPieza } from '../../domain/enums';
import type { ISnapshotRobot } from '../../domain/types';
import { ClienteHttp } from './ClienteHttp';
import { M3HttpClient } from './M3Client';
import type {
  ActualizarSaldoRequest,
  ActualizarSaldoResponse,
  EmbargoPiezasRequest,
  EmbargoPiezasResponse,
  IM3ClientExtendido,
} from './contracts';

export class M3HttpClientExtendido implements IM3ClientExtendido {
  private readonly clienteBase: M3HttpClient;
  private readonly httpSaldo: ClienteHttp<ActualizarSaldoRequest, ActualizarSaldoResponse>;
  private readonly httpEmbargo: ClienteHttp<EmbargoPiezasRequest, EmbargoPiezasResponse>;

  constructor(
    baseUrl: string = ConfiguracionApp.obtenerInstancia().m3BaseUrl,
    maxIntentos = 3,
    timeoutMs = 5000,
    fetchFn: typeof fetch = fetch
  ) {
    this.clienteBase = new M3HttpClient(baseUrl, fetchFn, timeoutMs);
    this.httpSaldo = new ClienteHttp<ActualizarSaldoRequest, ActualizarSaldoResponse>(
      baseUrl,
      maxIntentos,
      timeoutMs,
      fetchFn
    );
    this.httpEmbargo = new ClienteHttp<EmbargoPiezasRequest, EmbargoPiezasResponse>(
      baseUrl,
      maxIntentos,
      timeoutMs,
      fetchFn
    );
  }

  public obtenerAlineacion(jugadorId: string): Promise<ISnapshotRobot[]> {
    return this.clienteBase.obtenerAlineacion(jugadorId);
  }

  public async actualizarSaldo(
    jugadorId: string,
    body: ActualizarSaldoRequest
  ): Promise<ActualizarSaldoResponse> {
    const idLimpio = encodeURIComponent(jugadorId.trim());
    const respuesta = await this.httpSaldo.put(`/api/v1/jugadores/${idLimpio}/saldo`, body);
    return respuesta.data;
  }

  public async embargarPiezas(
    jugadorId: string,
    body: EmbargoPiezasRequest
  ): Promise<EmbargoPiezasResponse> {
    const idLimpio = encodeURIComponent(jugadorId.trim());
    const respuesta = await this.httpEmbargo.post(
      `/api/v1/jugadores/${idLimpio}/embargo-piezas`,
      body
    );
    return respuesta.data;
  }
}

export class M3MockClient implements IM3ClientExtendido {
  private readonly saldos = new Map<string, number>();
  public readonly piezasEmbargadas: string[] = [];

  public async obtenerAlineacion(jugadorId: string): Promise<ISnapshotRobot[]> {
    const idLimpio = jugadorId.trim();
    return [
      {
        robot_id: `mock-robot-${idLimpio}-1`,
        nombre: `Titan-${idLimpio}`,
        chasis: {
          pieza_id: `mock-chasis-${idLimpio}-1`,
          nombre: 'Chasis Acero MK1',
          tipo: TipoPieza.CHASIS,
          hp_max: 100,
          hp_actual: 100,
          defensa: 10,
          equipada: true,
          marcada_embargo: false,
        },
        armas: [
          {
            pieza_id: `mock-arma-${idLimpio}-1`,
            nombre: 'Cañón Plasma',
            tipo: TipoPieza.ARMA,
            hp_max: 60,
            hp_actual: 60,
            dano: 25,
            equipada: true,
            marcada_embargo: false,
          },
        ],
        escudo: {
          pieza_id: `mock-escudo-${idLimpio}-1`,
          nombre: 'Escudo Deflector',
          tipo: TipoPieza.ESCUDO,
          hp_max: 50,
          hp_actual: 50,
          defensa: 15,
          equipada: true,
          marcada_embargo: false,
        },
        fuera_de_combate: false,
      },
    ];
  }

  public async actualizarSaldo(
    jugadorId: string,
    body: ActualizarSaldoRequest
  ): Promise<ActualizarSaldoResponse> {
    const idLimpio = jugadorId.trim();
    const saldoAnterior = this.saldos.get(idLimpio) ?? 1000;
    const nuevoSaldo =
      body.operacion === 'DEBITO' ? saldoAnterior - body.monto : saldoAnterior + body.monto;

    this.saldos.set(idLimpio, nuevoSaldo);

    return {
      jugador_id: idLimpio,
      saldo_anterior: saldoAnterior,
      nuevo_saldo: nuevoSaldo,
    };
  }

  public async embargarPiezas(
    _jugadorId: string,
    body: EmbargoPiezasRequest
  ): Promise<EmbargoPiezasResponse> {
    this.piezasEmbargadas.push(...body.piezas_confiscadas_ids);
    return {
      removidas: [...body.piezas_confiscadas_ids],
      inventario_actualizado: true,
    };
  }
}