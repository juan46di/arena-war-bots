import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../src/interfaces/http/app';

describe('App HTTP base (Express)', () => {
  const app = crearApp();

  it('GET /health responde 200 con estado del servicio y de BD', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('war-bots-arena-m4');
    expect(res.body.database).toEqual(
      expect.objectContaining({
        connected: expect.any(Boolean),
        readyState: expect.any(Number),
      })
    );
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api/v1/arena responde 200 con información del módulo', async () => {
    const res = await request(app).get('/api/v1/arena');

    expect(res.status).toBe(200);
    expect(res.body.modulo).toContain('M4');
    expect(res.body.estado).toBe('core_inicializado');
    expect(Array.isArray(res.body.rutas_pendientes)).toBe(true);
  });

  it('responde 404 JSON ante rutas inexistentes', async () => {
    const res = await request(app).get('/api/v1/arena/no-existe');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NOT_FOUND');
  });
});
