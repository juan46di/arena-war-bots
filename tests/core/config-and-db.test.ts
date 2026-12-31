import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfiguracionApp } from '../../src/config/ConfiguracionApp';
import { ConexionMongoDB } from '../../src/config/ConexionMongoDB';

describe('ConfiguracionApp (Singleton)', () => {
  const envOriginal = { ...process.env };

  afterEach(() => {
    process.env = { ...envOriginal };
    ConfiguracionApp.reiniciarInstancia();
    vi.restoreAllMocks();
  });

  it('devuelve siempre la misma instancia', () => {
    const primera = ConfiguracionApp.obtenerInstancia();
    const segunda = ConfiguracionApp.obtenerInstancia();
    expect(primera).toBe(segunda);
  });

  it('aplica valores por defecto seguros cuando no hay variables de entorno', () => {
    delete process.env.PORT;
    delete process.env.NODE_ENV;
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB_NAME;
    delete process.env.M3_BASE_URL;
    delete process.env.CORS_ORIGIN;

    const config = ConfiguracionApp.obtenerInstancia();

    expect(config.puerto).toBe(3004);
    expect(config.entorno).toBe('development');
    expect(config.mongoUri).toBe('');
    expect(config.mongoDbName).toBe('arena_combate_db');
    expect(config.m3BaseUrl).toBe('http://localhost:3003');
    expect(config.corsOrigin).toBe('*');
  });

  it('lee correctamente las variables de entorno configuradas', () => {
    process.env.PORT = '4000';
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = 'mongodb://localhost:27017';
    process.env.MONGODB_DB_NAME = 'arena_test_db';
    process.env.M3_BASE_URL = 'http://m3-service:3003';
    process.env.CORS_ORIGIN = 'https://war-bots.example.com';

    const config = ConfiguracionApp.obtenerInstancia();

    expect(config.puerto).toBe(4000);
    expect(config.entorno).toBe('test');
    expect(config.mongoUri).toBe('mongodb://localhost:27017');
    expect(config.mongoDbName).toBe('arena_test_db');
    expect(config.m3BaseUrl).toBe('http://m3-service:3003');
    expect(config.corsOrigin).toBe('https://war-bots.example.com');
  });

  it('lanza error si PORT no es un puerto válido', () => {
    process.env.PORT = 'invalido';
    expect(() => ConfiguracionApp.obtenerInstancia()).toThrow(/Puerto inválido/);
  });
});

describe('ConexionMongoDB (Singleton)', () => {
  const envOriginal = { ...process.env };

  afterEach(() => {
    process.env = { ...envOriginal };
    ConfiguracionApp.reiniciarInstancia();
    ConexionMongoDB.reiniciarInstancia();
    vi.restoreAllMocks();
  });

  it('devuelve siempre la misma instancia', () => {
    const primera = ConexionMongoDB.obtenerInstancia();
    const segunda = ConexionMongoDB.obtenerInstancia();
    expect(primera).toBe(segunda);
  });

  it('lanza error descriptivo si falta MONGODB_URI', async () => {
    delete process.env.MONGODB_URI;
    ConfiguracionApp.reiniciarInstancia();
    const conexion = ConexionMongoDB.obtenerInstancia();

    await expect(conexion.conectar()).rejects.toThrow(/MONGODB_URI no está definida/);
  });

  it('delega la conexión a mongoose.connect con el nombre de BD configurado', async () => {
    const connectSpy = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    const conexion = ConexionMongoDB.obtenerInstancia();

    const resultado = await conexion.conectar('mongodb://localhost:27017', 'arena_combate_db');

    expect(resultado).toBe(mongoose);
    expect(connectSpy).toHaveBeenCalledOnce();
    expect(connectSpy).toHaveBeenCalledWith('mongodb://localhost:27017', {
      dbName: 'arena_combate_db',
    });
  });

  it('reutiliza la conexión existente cuando readyState === 1', async () => {
    const originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 1,
    });
    const connectSpy = vi.spyOn(mongoose, 'connect');

    try {
      const conexion = ConexionMongoDB.obtenerInstancia();
      const resultado = await conexion.conectar('mongodb://localhost:27017');

      expect(resultado).toBe(mongoose);
      expect(conexion.estaConectada()).toBe(true);
      expect(connectSpy).not.toHaveBeenCalled();
    } finally {
      if (originalReadyState) {
        Object.defineProperty(mongoose.connection, 'readyState', originalReadyState);
      }
    }
  });
});
