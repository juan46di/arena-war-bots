import { ConfiguracionApp } from '../../config/ConfiguracionApp';
import { M2HttpClient, M2MockClient } from './M2Client';
import { M3HttpClientExtendido, M3MockClient } from './M3ExtendedClient';
import type { IM2Client, IM3ClientExtendido } from './contracts';

export interface ClientesExternos {
  m2: IM2Client;
  m3: IM3ClientExtendido;
}

export interface OpcionesFactory {
  useMocks?: boolean;
  m2BaseUrl?: string;
  m3BaseUrl?: string;
  maxIntentos?: number;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export abstract class ClienteExternoFactory {
  public abstract crearClienteM2(): IM2Client;
  public abstract crearClienteM3(): IM3ClientExtendido;

  public crearTodos(): ClientesExternos {
    return {
      m2: this.crearClienteM2(),
      m3: this.crearClienteM3(),
    };
  }

  public static obtenerFactory(opciones: OpcionesFactory = {}): ClienteExternoFactory {
    const config = ConfiguracionApp.obtenerInstancia();
    const usarMocks = opciones.useMocks ?? config.useMocks;

    if (usarMocks) {
      return new MockClienteExternoFactory();
    }

    return new HttpClienteExternoFactory(
      opciones.m2BaseUrl ?? config.m2BaseUrl,
      opciones.m3BaseUrl ?? config.m3BaseUrl,
      opciones.maxIntentos,
      opciones.timeoutMs,
      opciones.fetchFn
    );
  }
}

export class MockClienteExternoFactory extends ClienteExternoFactory {
  public crearClienteM2(): IM2Client {
    return new M2MockClient();
  }

  public crearClienteM3(): IM3ClientExtendido {
    return new M3MockClient();
  }
}

export class HttpClienteExternoFactory extends ClienteExternoFactory {
  private readonly m2BaseUrl: string;
  private readonly m3BaseUrl: string;
  private readonly maxIntentos?: number;
  private readonly timeoutMs?: number;
  private readonly fetchFn?: typeof fetch;

  constructor(
    m2BaseUrl: string,
    m3BaseUrl: string,
    maxIntentos?: number,
    timeoutMs?: number,
    fetchFn?: typeof fetch
  ) {
    super();
    this.m2BaseUrl = m2BaseUrl;
    this.m3BaseUrl = m3BaseUrl;
    this.maxIntentos = maxIntentos;
    this.timeoutMs = timeoutMs;
    this.fetchFn = fetchFn;
  }

  public crearClienteM2(): IM2Client {
    return new M2HttpClient(
      this.m2BaseUrl,
      this.maxIntentos,
      this.timeoutMs,
      this.fetchFn
    );
  }

  public crearClienteM3(): IM3ClientExtendido {
    return new M3HttpClientExtendido(
      this.m3BaseUrl,
      this.maxIntentos,
      this.timeoutMs,
      this.fetchFn
    );
  }
}