import dotenv from 'dotenv';

dotenv.config();

/**
 * Patrón Singleton: gestiona una única instancia tipada de la configuración
 * de entorno de la aplicación.
 */
export class ConfiguracionApp {
  private static instancia: ConfiguracionApp | null = null;

  public readonly puerto: number;
  public readonly entorno: string;
  public readonly mongoUri: string;
  public readonly mongoDbName: string;
  public readonly m3BaseUrl: string;
  public readonly corsOrigin: string;

  // Propiedades m2BaseUrl y useMock
  public readonly m2BaseUrl: string;
  public readonly useMocks: boolean;

  private constructor() {
    this.puerto = ConfiguracionApp.parsearPuerto(process.env.PORT);
    this.entorno = process.env.NODE_ENV?.trim() || 'development';
    this.mongoUri = process.env.MONGODB_URI?.trim() || '';
    this.mongoDbName = process.env.MONGODB_DB_NAME?.trim() || 'arena_combate_db';
    this.m2BaseUrl = process.env.M2_BASE_URL?.trim() || 'http://localhost:3002';
    this.m3BaseUrl = process.env.M3_BASE_URL?.trim() || 'http://localhost:3003';
    this.useMocks = ConfiguracionApp.parsearBooleano(process.env.USE_MOCKS, false);
    this.corsOrigin = process.env.CORS_ORIGIN?.trim() || '*';
  }

  public static obtenerInstancia(): ConfiguracionApp {
    if (!ConfiguracionApp.instancia) {
      ConfiguracionApp.instancia = new ConfiguracionApp();
    }
    return ConfiguracionApp.instancia;
  }

  /**
   * Permite reiniciar la instancia en pruebas unitarias para releer process.env.
   */
  public static reiniciarInstancia(): void {
    ConfiguracionApp.instancia = null;
  }

  private static parsearPuerto(valor: string | undefined): number {
    if (!valor || valor.trim() === '') {
      return 3004;
    }

    const puerto = Number(valor);
    if (!Number.isInteger(puerto) || puerto <= 0 || puerto > 65535) {
      throw new Error(`Puerto inválido en variable PORT: "${valor}". Debe ser un entero entre 1 y 65535.`);
    }

    return puerto;
  }

  private static parsearBooleano(valor: string | undefined, defecto: boolean): boolean {
    if (!valor || valor.trim() === '') {
      return defecto;
    }
    const normalizado = valor.trim().toLowerCase();
    if (normalizado === 'true' || normalizado === '1') return true;
    if (normalizado === 'false' || normalizado === '0') return false;
    throw new Error(`Valor booleano inválido: "${valor}". Usa "true" o "false".`);
  }
}
