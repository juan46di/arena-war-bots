import type { Server } from 'http';
import { ConfiguracionApp } from './config/ConfiguracionApp';
import { ConexionMongoDB } from './config/ConexionMongoDB';
import { crearApp } from './interfaces/http/app';

async function iniciarServidor(): Promise<void> {
  const config = ConfiguracionApp.obtenerInstancia();
  const conexionDb = ConexionMongoDB.obtenerInstancia();

  await conexionDb.conectar();
  console.log(`[MongoDB] Conectado a la base de datos "${config.mongoDbName}".`);

  const app = crearApp();
  const server: Server = app.listen(config.puerto, () => {
    console.log(
      `[Server] Arena WAR-BOTS (M4) escuchando en http://localhost:${config.puerto} (${config.entorno})`
    );
  });

  const cerrarOrdenadamente = (senal: string): void => {
    console.log(`[Server] Señal ${senal} recibida. Cerrando recursos...`);
    server.close(async () => {
      await conexionDb.desconectar();
      console.log('[MongoDB] Conexión cerrada correctamente.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => cerrarOrdenadamente('SIGINT'));
  process.on('SIGTERM', () => cerrarOrdenadamente('SIGTERM'));
}

void iniciarServidor().catch((error: unknown) => {
  const mensaje = error instanceof Error ? error.message : String(error);
  console.error(`[Bootstrap] Error fatal al iniciar el servidor: ${mensaje}`);
  process.exit(1);
});
