import { AppError } from '../../interfaces/http/middlewares/errorHandler';
import type { RespuestaAPI } from './contracts';

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface OpcionesPeticion<TReq = unknown> {
  metodo: MetodoHttp;
  ruta: string;
  body?: TReq;
  headers?: Record<string, string>;
}

export type FuncionPeticion = <TReq = unknown, TRes = unknown>(
  opciones: OpcionesPeticion<TReq>
) => Promise<RespuestaAPI<TRes>>;

export function* generarIntentos(maxIntentos: number): Generator<number, void, unknown> {
  const limite = Math.max(1, maxIntentos);
  for (let intento = 1; intento <= limite; intento++) {
    yield intento;
  }
}

export function crearClienteConReintentos(
  baseUrl: string,
  maxIntentos = 3,
  timeoutMs = 5000,
  fetchFn: typeof fetch = fetch
): FuncionPeticion {
  const urlBaseLimpia = baseUrl.replace(/\/+$/, '');
  const intentosPermitidos = Math.max(1, maxIntentos);

  return async function ejecutarPeticion<TReq = unknown, TRes = unknown>(
    opciones: OpcionesPeticion<TReq>
  ): Promise<RespuestaAPI<TRes>> {
    const rutaLimpia = opciones.ruta.startsWith('/') ? opciones.ruta : `/${opciones.ruta}`;
    const url = `${urlBaseLimpia}${rutaLimpia}`;
    let ultimoError: unknown;

    for (const _intento of generarIntentos(intentosPermitidos)) {
      try {
        const headers: Record<string, string> = {
          Accept: 'application/json',
          ...(opciones.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...opciones.headers,
        };

        const respuesta = await fetchFn(url, {
          method: opciones.metodo,
          headers,
          body: opciones.body !== undefined ? JSON.stringify(opciones.body) : undefined,
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (respuesta.ok) {
          const data = (await respuesta.json()) as TRes;
          return {
            ok: true,
            status: respuesta.status,
            data,
          };
        }

        if (respuesta.status >= 400 && respuesta.status < 500) {
          throw new AppError(
            `Error HTTP ${respuesta.status} al llamar a ${url}.`,
            502,
            'EXTERNAL_CLIENT_ERROR'
          );
        }

        ultimoError = new AppError(
          `Error HTTP ${respuesta.status} en servicio externo (${url}).`,
          502,
          'EXTERNAL_SERVICE_UNAVAILABLE'
        );
      } catch (error) {
        if (error instanceof AppError && error.code === 'EXTERNAL_CLIENT_ERROR') {
          throw error;
        }
        ultimoError = error;
      }
    }

    if (ultimoError instanceof AppError) {
      throw ultimoError;
    }

    const detalle = ultimoError instanceof Error ? ultimoError.message : String(ultimoError);
    throw new AppError(
      `Fallaron ${intentosPermitidos} intentos al conectar con ${url}: ${detalle}`,
      502,
      'EXTERNAL_SERVICE_UNAVAILABLE'
    );
  };
}

export class ClienteHttp<TReq = unknown, TRes = unknown> {
  private readonly ejecutar: FuncionPeticion;

  constructor(
    baseUrl: string,
    maxIntentos = 3,
    timeoutMs = 5000,
    fetchFn: typeof fetch = fetch
  ) {
    this.ejecutar = crearClienteConReintentos(baseUrl, maxIntentos, timeoutMs, fetchFn);
  }

  public enviar(
    metodo: MetodoHttp,
    ruta: string,
    body?: TReq,
    headers?: Record<string, string>
  ): Promise<RespuestaAPI<TRes>> {
    return this.ejecutar<TReq, TRes>({ metodo, ruta, body, headers });
  }

  public get(ruta: string, headers?: Record<string, string>): Promise<RespuestaAPI<TRes>> {
    return this.enviar('GET', ruta, undefined, headers);
  }

  public post(
    ruta: string,
    body: TReq,
    headers?: Record<string, string>
  ): Promise<RespuestaAPI<TRes>> {
    return this.enviar('POST', ruta, body, headers);
  }

  public put(
    ruta: string,
    body: TReq,
    headers?: Record<string, string>
  ): Promise<RespuestaAPI<TRes>> {
    return this.enviar('PUT', ruta, body, headers);
  }

  
}