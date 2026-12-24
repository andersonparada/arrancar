import Fastify from 'fastify';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ContextoDeSesion } from '../aplicacion/contexto-de-sesion.js';
import type { RastroDeSoporte } from '../aplicacion/rastro-de-soporte.js';
import { usarRastroDeSoporte } from './peticion-de-soporte.js';
import { rastrearEscrituras } from './rastreo-de-escrituras.js';

let pasos: string[] = [];
let falla: 'intento' | 'resultado' | null = null;

const rastro: RastroDeSoporte = {
  intento: async ({ metodo, ruta, ids, ensayo }) => {
    if (falla === 'intento') throw new Error('sin bitácora');
    const conEnsayo = ensayo === undefined ? '' : ` ensayo=${ensayo}`;
    pasos.push(`intento ${metodo} ${ruta} ${JSON.stringify(ids)}${conEnsayo}`);
    return 'i1';
  },
  resultado: async (_peticion, { intentoId, estado }) => {
    if (falla === 'resultado') throw new Error('sin bitácora');
    pasos.push(`resultado ${intentoId} ${estado}`);
  },
  rechazo: async () => undefined,
};

async function aplicacion(esSuperacceso = true) {
  usarRastroDeSoporte(rastro);
  const app = Fastify();
  app.decorateRequest('contexto', null);
  app.addHook('onRequest', async (solicitud) => {
    solicitud.contexto = { usuario: { id: 'u', esSuperacceso }, empresa: null } as unknown as ContextoDeSesion;
  });
  rastrearEscrituras(app);
  app.post('/cosas/:id', async (_solicitud, respuesta) => {
    pasos.push('ejecuta');
    return respuesta.status(201).send({});
  });
  app.get('/cosas/:id', async () => ({}));
  return app;
}

beforeEach(() => {
  pasos = [];
  falla = null;
});

describe('rastreo de las escrituras de soporte', () => {
  it('anota el intento antes de ejecutar y el resultado antes de responder, sin el cuerpo', async () => {
    const app = await aplicacion();

    await app.inject({ method: 'POST', url: '/cosas/7', payload: { secreto: 'no se anota' } });

    expect(pasos).toEqual(['intento POST /cosas/:id {"id":"7"}', 'ejecuta', 'resultado i1 201']);
  });

  it('de la consulta solo anota si la importación era un ensayo', async () => {
    const app = await aplicacion();

    await app.inject({ method: 'POST', url: '/cosas/7?ensayo=true&nit=123' });
    await app.inject({ method: 'POST', url: '/cosas/7?ensayo=false' });

    expect(pasos.filter((paso) => paso.startsWith('intento'))).toEqual([
      'intento POST /cosas/:id {"id":"7"} ensayo=true',
      'intento POST /cosas/:id {"id":"7"} ensayo=false',
    ]);
  });

  it('si no puede anotar el intento, no ejecuta', async () => {
    falla = 'intento';
    const app = await aplicacion();

    const respuesta = await app.inject({ method: 'POST', url: '/cosas/7' });

    expect(respuesta.statusCode).toBe(500);
    expect(pasos).toEqual([]);
  });

  it('si no puede anotar el resultado, responde igual y queda el intento sin él', async () => {
    falla = 'resultado';
    const app = await aplicacion();

    const respuesta = await app.inject({ method: 'POST', url: '/cosas/7' });

    expect(respuesta.statusCode).toBe(201);
    expect(pasos).toEqual(['intento POST /cosas/:id {"id":"7"}', 'ejecuta']);
  });

  it('no anota las lecturas ni lo que escribe un usuario de la empresa', async () => {
    await (await aplicacion()).inject({ method: 'GET', url: '/cosas/7' });
    await (await aplicacion(false)).inject({ method: 'POST', url: '/cosas/7' });

    expect(pasos).toEqual(['ejecuta']);
  });
});
