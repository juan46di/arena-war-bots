import mongoose from 'mongoose';
import { ConfiguracionApp } from './ConfiguracionApp';

/**
 * Patrón Singleton: garantiza una única conexión activa hacia MongoDB Atlas
 * (`arena_combate_db`) durante el ciclo de vida del proceso.
 */
export class ConexionMongoDB {
  private static instancia: ConexionMongoDB | null = null;

  private constructor() {}

  public static obtenerInstancia(): ConexionMongoDB {
    if (!ConexionMongoDB.instancia) {
      ConexionMongoDB.instancia = new ConexionMongoDB();
    }
    return ConexionMongoDB.instancia;
  }

  /**
   * Permite reiniciar la referencia Singleton en pruebas unitarias.
   */
  public static reiniciarInstancia(): void {
    ConexionMongoDB.instancia = null;
  }

  public async conectar(uri?: string, dbName?: string): Promise<typeof mongoose> {
    if (mongoose.connection.readyState === 1) {
      return mongoose;
    }

    const config = ConfiguracionApp.obtenerInstancia();
    const uriFinal = (uri ?? config.mongoUri).trim();
    const dbNameFinal = (dbName ?? config.mongoDbName).trim() || 'arena_combate_db';

    if (!uriFinal) {
      throw new Error(
        'MONGODB_URI no está definida. Configura la variable en tu archivo .env o pásala explícitamente.'
      );
    }

    return mongoose.connect(uriFinal, {
      dbName: dbNameFinal,
    });
  }

  public async desconectar(): Promise<void> {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }

  public estaConectada(): boolean {
    return mongoose.connection.readyState === 1;
  }

  public obtenerEstadoConexion(): number {
    return mongoose.connection.readyState;
  }
}
