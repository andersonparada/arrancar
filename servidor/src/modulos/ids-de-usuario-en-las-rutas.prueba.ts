/**
 * SOP-1e: un UUID en mayúsculas es el mismo usuario, así que toda ruta con un `:usuarioId` lo pasa a minúsculas antes de
 * que alguien lo compare con el de la sesión. Una ruta nueva usa `idDeUsuario` o falla aquí.
 */
import Fastify, { type RouteOptions } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { registrarRutas } from '../aplicacion.js';
import { establecerRegistroModulos } from './core/modulos-sistema/registro-global.js';
import { RegistroModulos } from './core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from './indice.js';

/** Pendiente: Planilla no se tocó en SOP-1e. Solo se quita de aquí, no se agrega. */
const PENDIENTES = ['/planilla/'];
const MAYUSCULAS = '5F0D3A52-33A7-4D19-8C51-0B4A3A9B0C11';
const PARAMETRO = /:(\w*[uU]suarioId)\b/g;

interface Parametro {
  ruta: string;
  nombre: string;
  esquema: z.ZodType | undefined;
}

let parametros: Parametro[];

function parametrosDe({ url, schema }: RouteOptions): Parametro[] {
  const params = schema?.params as z.ZodObject | undefined;
  const ruta = url.replace(/^\/api/, '');
  return [...ruta.matchAll(PARAMETRO)].map(([, nombre]) => ({
    ruta,
    nombre: nombre!,
    esquema: params?.shape[nombre!] as z.ZodType | undefined,
  }));
}

beforeAll(async () => {
  establecerRegistroModulos(new RegistroModulos(definicionesModulos));
  const app = Fastify();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorate('rateLimit', () => async () => undefined);
  const registradas: RouteOptions[] = [];
  app.addHook('onRoute', (ruta) => void registradas.push(ruta));
  await registrarRutas(app);
  await app.ready();
  parametros = registradas.flatMap(parametrosDe);
  await app.close();
});

describe('el id de usuario en las rutas', () => {
  it('llega en minúsculas', () => {
    const sinNormalizar = parametros
      .filter(({ ruta }) => !PENDIENTES.some((pendiente) => ruta.startsWith(pendiente)))
      .filter(({ esquema }) => esquema?.safeParse(MAYUSCULAS).data !== MAYUSCULAS.toLowerCase())
      .map(({ ruta }) => ruta);

    expect([...new Set(sinNormalizar)]).toEqual([]);
    expect(parametros.length).toBeGreaterThan(10);
  });
});
