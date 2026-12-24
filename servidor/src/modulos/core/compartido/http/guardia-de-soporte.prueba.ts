import type { FastifyReply, FastifyRequest } from 'fastify';
import { beforeAll, describe, expect, it } from 'vitest';
import { establecerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import { RegistroModulos } from '../../modulos-sistema/registro-modulos.js';
import type { ContextoDeSesion } from '../aplicacion/contexto-de-sesion.js';
import type { PeticionDeSoporte } from '../aplicacion/rastro-de-soporte.js';
import { proteger, usarValidadorDeSesion, type OpcionesProteccion } from './guardias.js';
import { usarRastroDeSoporte } from './peticion-de-soporte.js';

const PERMISOS = [
  'bancos.conceptos.ver',
  'bancos.conceptos.crear',
  'bancos.notas.crear',
  'bancos.solicitudes.aprobar',
  'bancos.sin-clasificar.crear',
];

let esSuperacceso = true;
let modulosActivos = new Set(['bancos']);
const permisosDeLaSesion = new Set(PERMISOS);
const rechazos: PeticionDeSoporte[] = [];

beforeAll(() => {
  usarRastroDeSoporte({
    intento: async () => 'intento',
    resultado: async () => undefined,
    rechazo: async (peticion) => void rechazos.push(peticion),
  });
  establecerRegistroModulos(
    new RegistroModulos([
      {
        clave: 'bancos',
        nombre: 'Bancos',
        descripcion: 'De prueba',
        permisos: PERMISOS.map((clave) => ({ clave, descripcion: clave })),
        permisosDeSoporte: {
          configura: { 'bancos.conceptos': ['crear'] },
          soloEmpresa: { 'bancos.notas': ['crear'], 'bancos.solicitudes': ['aprobar'] },
        },
      },
    ]),
  );
  usarValidadorDeSesion({
    validar: async () => ({
      renovadaHasta: null,
      contexto: {
        usuario: { id: 'u', usuario: 'alguien', nombre: 'Alguien', esSuperacceso },
        empresa: { id: 'e', nombre: 'Empresa', cuentaId: 'c', cuentaNombre: 'Cuenta' },
        modulosActivos,
        permisos: permisosDeLaSesion,
      } as unknown as ContextoDeSesion,
    }),
  });
});

/** Corre los `preHandler` de una ruta, uno tras otro, y devuelve los permisos con que queda la petición. */
async function pedir(metodo: string, ...opciones: OpcionesProteccion[]): Promise<string[]> {
  const solicitud = {
    method: metodo,
    cookies: { arrancar_sesion: 't' },
    contexto: null,
    ip: '10.0.0.1',
    params: { id: 'registro' },
    routeOptions: { url: '/api/bancos/notas/:id' },
  } as unknown as FastifyRequest;
  for (const una of opciones) {
    const guardia = proteger(una) as unknown as (s: FastifyRequest, r: FastifyReply) => Promise<void>;
    await guardia(solicitud, {} as FastifyReply);
  }
  return [...solicitud.contexto!.permisos].sort();
}

const noOpera = { codigo: 'superacceso_no_opera' };
const deLaEmpresa = { permiso: 'bancos.notas.crear' };
const queConfigura = { permiso: 'bancos.conceptos.crear' };

describe('guardia de soporte', () => {
  it('soporte consulta con cualquier permiso y conserva todos', async () => {
    await expect(pedir('GET', deLaEmpresa)).resolves.toEqual([...PERMISOS].sort());
    await expect(pedir('HEAD', deLaEmpresa)).resolves.toHaveLength(PERMISOS.length);
  });

  it('al escribir lo que configura, pierde los permisos que son de la empresa sin tocar el conjunto original', async () => {
    await expect(pedir('POST', queConfigura)).resolves.toEqual(['bancos.conceptos.crear', 'bancos.conceptos.ver']);
    expect(permisosDeLaSesion.size).toBe(PERMISOS.length);
  });

  it.each([
    ['un permiso de la empresa', [deLaEmpresa]],
    ['un permiso sin clasificar', [{ permiso: 'bancos.sin-clasificar.crear' }]],
    ['un módulo sin permiso', [{ modulo: 'bancos' }]],
    ['dos permisos, uno de la empresa', [queConfigura, deLaEmpresa]],
  ])('no escribe con %s', async (_caso, opciones) => {
    await expect(pedir('POST', ...opciones)).rejects.toMatchObject(noOpera);
  });

  it.each(['GET', 'HEAD', 'POST'])('«nunca» rechaza también un %s', async (metodo) => {
    await expect(pedir(metodo, { ...queConfigura, soporte: 'nunca' })).rejects.toMatchObject(noOpera);
  });

  it('la marca de la ruta deja pasar y conserva solo el permiso que la ruta declara', async () => {
    await expect(pedir('POST', { ...deLaEmpresa, soporte: 'configura' })).resolves.toEqual([
      'bancos.conceptos.crear',
      'bancos.conceptos.ver',
      'bancos.notas.crear',
    ]);
    await expect(pedir('POST', { modulo: 'bancos', soporte: 'consulta' })).resolves.not.toContain('bancos.notas.crear');
  });

  it('con dos guardias marcadas conserva lo de las dos y nada más', async () => {
    const aprobar = { permiso: 'bancos.solicitudes.aprobar', soporte: 'consulta' as const };

    await expect(pedir('POST', { ...deLaEmpresa, soporte: 'consulta' }, aprobar)).resolves.toEqual([
      'bancos.conceptos.crear',
      'bancos.conceptos.ver',
      'bancos.notas.crear',
      'bancos.solicitudes.aprobar',
    ]);
  });

  it('cada rechazo, también el de un GET, es una sola entrada con la ruta y el permiso, sin el cuerpo', async () => {
    rechazos.length = 0;
    await expect(pedir('GET', { ...queConfigura, soporte: 'nunca' })).rejects.toMatchObject(noOpera);
    await expect(pedir('POST', queConfigura, deLaEmpresa)).rejects.toMatchObject(noOpera);
    await pedir('POST', queConfigura);

    expect(rechazos.map((r) => [r.metodo, r.permisos])).toEqual([
      ['GET', ['bancos.conceptos.crear']],
      ['POST', ['bancos.notas.crear']],
    ]);
    expect(rechazos[0]).toEqual({
      usuarioId: 'u',
      empresaId: 'e',
      direccionIp: '10.0.0.1',
      metodo: 'GET',
      ruta: '/api/bancos/notas/:id',
      permisos: ['bancos.conceptos.crear'],
      ids: { id: 'registro' },
    });
  });

  it('a un usuario de la empresa no le cambia nada', async () => {
    esSuperacceso = false;
    await expect(pedir('POST', deLaEmpresa)).resolves.toHaveLength(PERMISOS.length);
    esSuperacceso = true;
  });

  it('con el módulo apagado responde como siempre', async () => {
    modulosActivos = new Set();
    await expect(pedir('POST', deLaEmpresa)).rejects.toMatchObject({ codigo: 'sin_permiso' });
    modulosActivos = new Set(['bancos']);
  });
});
