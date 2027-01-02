import { ConfiguracionApp } from '../../config/ConfiguracionApp';
import { ClienteHttp } from './ClienteHttp';
import type {
  IM2Client,
  RecepcionDesechoRequest,
  RecepcionDesechoResponse,
} from './contracts';

export class M2HttpClient implements IM2Client {
  private readonly http: ClienteHttp<RecepcionDesechoRequest, RecepcionDesechoResponse>;

  constructor(
    baseUrl: string = ConfiguracionApp.obtenerInstancia().m2BaseUrl,
    maxIntentos = 3,
    timeoutMs = 5000,
    fetchFn: typeof fetch = fetch
  ) {
    this.http = new ClienteHttp<RecepcionDesechoRequest, RecepcionDesechoResponse>(
      baseUrl,
      maxIntentos,
      timeoutMs,
      fetchFn
    );
  }

  public async enviarDesecho(body: RecepcionDesechoRequest): Promise<RecepcionDesechoResponse> {
    const respuesta = await this.http.post('/api/v1/chatarreria/recepcion-desecho', body);
    return respuesta.data;
  }
}

export class M2MockClient implements IM2Client {
  public readonly recepciones: RecepcionDesechoRequest[] = [];
  private contador = 0;

  public async enviarDesecho(body: RecepcionDesechoRequest): Promise<RecepcionDesechoResponse> {
    this.contador += 1;
    this.recepciones.push(body);
    return {
      recepcion_id: `mock-m2-rec-${this.contador}`,
      estado: 'TASADO',
    };
  }
}