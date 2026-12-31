import { ConfiguracionApp } from '../../config/ConfiguracionApp';
import { TipoPieza } from '../../domain/enums';
import type { ISnapshotPieza, ISnapshotRobot } from '../../domain/types';
import { AppError } from '../../interfaces/http/middlewares/errorHandler';

export interface IM3Client {
  obtenerAlineacion(jugadorId: string): Promise<ISnapshotRobot[]>;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

function normalizarPieza(
  valor: unknown,
  tipoEsperado?: TipoPieza
): ISnapshotPieza {
  if (!esObjeto(valor)) {
    throw new AppError('Respuesta de M3 inválida: una pieza no es un objeto.', 502, 'M3_INVALID_RESPONSE');
  }

  const piezaId = typeof valor.pieza_id === 'string' ? valor.pieza_id.trim() : '';
  const tipo = valor.tipo;
  const hpMax = valor.hp_max;
  const hpActual = valor.hp_actual;

  if (!piezaId) {
    throw new AppError('Respuesta de M3 inválida: pieza sin pieza_id.', 502, 'M3_INVALID_RESPONSE');
  }

  if (typeof tipo !== 'string' || !Object.values(TipoPieza).includes(tipo as TipoPieza)) {
    throw new AppError('Respuesta de M3 inválida: tipo de pieza no reconocido.', 502, 'M3_INVALID_RESPONSE');
  }

  if (tipoEsperado && tipo !== tipoEsperado) {
    throw new AppError(
      `Respuesta de M3 inválida: se esperaba pieza de tipo ${tipoEsperado} y se recibió ${tipo}.`,
      502,
      'M3_INVALID_RESPONSE'
    );
  }

  if (!esNumeroFinito(hpMax) || hpMax < 1 || !esNumeroFinito(hpActual) || hpActual < 0) {
    throw new AppError(
      `Respuesta de M3 inválida: HP inválido en la pieza "${piezaId}".`,
      502,
      'M3_INVALID_RESPONSE'
    );
  }

  if (valor.dano !== undefined && (!esNumeroFinito(valor.dano) || valor.dano < 0)) {
    throw new AppError(
      `Respuesta de M3 inválida: dano inválido en la pieza "${piezaId}".`,
      502,
      'M3_INVALID_RESPONSE'
    );
  }

  if (valor.defensa !== undefined && (!esNumeroFinito(valor.defensa) || valor.defensa < 0)) {
    throw new AppError(
      `Respuesta de M3 inválida: defensa inválida en la pieza "${piezaId}".`,
      502,
      'M3_INVALID_RESPONSE'
    );
  }

  return {
    pieza_id: piezaId,
    nombre: typeof valor.nombre === 'string' ? valor.nombre : undefined,
    tipo: tipo as TipoPieza,
    hp_max: hpMax,
    hp_actual: hpActual,
    dano: valor.dano as number | undefined,
    defensa: valor.defensa as number | undefined,
    equipada: typeof valor.equipada === 'boolean' ? valor.equipada : true,
    marcada_embargo: typeof valor.marcada_embargo === 'boolean' ? valor.marcada_embargo : false,
  };
}

function normalizarRobot(valor: unknown): ISnapshotRobot {
  if (!esObjeto(valor)) {
    throw new AppError('Respuesta de M3 inválida: un robot no es un objeto.', 502, 'M3_INVALID_RESPONSE');
  }

  const robotId = typeof valor.robot_id === 'string' ? valor.robot_id.trim() : '';
  if (!robotId) {
    throw new AppError('Respuesta de M3 inválida: robot sin robot_id.', 502, 'M3_INVALID_RESPONSE');
  }

  const chasis = normalizarPieza(valor.chasis, TipoPieza.CHASIS);

  let armas: ISnapshotPieza[] = [];
  if (valor.armas !== undefined) {
    if (!Array.isArray(valor.armas)) {
      throw new AppError('Respuesta de M3 inválida: el campo armas debe ser un arreglo.', 502, 'M3_INVALID_RESPONSE');
    }
    armas = valor.armas.map((arma) => normalizarPieza(arma, TipoPieza.ARMA));
  }

  let escudo: ISnapshotPieza | null = null;
  if (valor.escudo !== undefined && valor.escudo !== null) {
    escudo = normalizarPieza(valor.escudo, TipoPieza.ESCUDO);
  }

  return {
    robot_id: robotId,
    nombre: typeof valor.nombre === 'string' ? valor.nombre : undefined,
    chasis,
    armas,
    escudo,
    fuera_de_combate: typeof valor.fuera_de_combate === 'boolean' ? valor.fuera_de_combate : false,
  };
}

function extraerArregloRobots(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (esObjeto(payload)) {
    if (Array.isArray(payload.robots)) {
      return payload.robots;
    }
    if (Array.isArray(payload.alineacion)) {
      return payload.alineacion;
    }
  }

  throw new AppError(
    'Respuesta de M3 inválida: se esperaba un arreglo de robots o { robots / alineacion }.',
    502,
    'M3_INVALID_RESPONSE'
  );
}

/**
 * Cliente HTTP hacia el Módulo 3 (`GET /robots/alineacion`).
 */
export class M3HttpClient implements IM3Client {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(
    baseUrl: string = ConfiguracionApp.obtenerInstancia().m3BaseUrl,
    fetchFn: typeof fetch = fetch,
    timeoutMs = 5000
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.fetchFn = fetchFn;
    this.timeoutMs = timeoutMs;
  }

  public async obtenerAlineacion(jugadorId: string): Promise<ISnapshotRobot[]> {
    const idLimpio = jugadorId.trim();
    const url = `${this.baseUrl}/robots/alineacion?jugador_id=${encodeURIComponent(idLimpio)}`;

    let respuesta: Response;
    try {
      respuesta = await this.fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      throw new AppError(
        `No se pudo conectar con Módulo 3 para obtener la alineación de "${idLimpio}": ${detalle}`,
        502,
        'M3_UNAVAILABLE'
      );
    }

    if (!respuesta.ok) {
      throw new AppError(
        `Módulo 3 respondió con estado HTTP ${respuesta.status} al consultar la alineación de "${idLimpio}".`,
        502,
        'M3_UNAVAILABLE'
      );
    }

    let payload: unknown;
    try {
      payload = await respuesta.json();
    } catch {
      throw new AppError(
        'Respuesta de M3 inválida: el cuerpo no es un JSON válido.',
        502,
        'M3_INVALID_RESPONSE'
      );
    }

    const robotsCrudos = extraerArregloRobots(payload);
    return robotsCrudos.map(normalizarRobot);
  }
}
