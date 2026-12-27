import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const CLAVE = '/api/configuracion/ganaderia.especies.habilitadas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let encargado: ClienteApi;
let fincaPropia: string;
let fincaAjena: string;

async function alta(cambios: Record<string, unknown>): Promise<string> {
  const datos = {
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2025-09-01',
    localidadId: fincaPropia,
    fierroAjeno: 'Fierro X',
    ...cambios,
  };
  const creado = await cuenta.propietario.post(ANIMALES, datos);
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
}

/** La hembra de la finca del encargado, servida por un macho que ya está en la otra finca. */
async function servida(hembra: string, toroId: string): Promise<string> {
  const datos = { hembraId: hembra, fecha: '2025-09-05', tipo: 'monta_natural', toroId };
  const creado = await cuenta.propietario.post('/api/ganaderia/servicios', datos);
  expect(creado.estado).toBe(201);
  return creado.cuerpo.servicio.id as string;
}

const parir = (madreId: string, servicioId: string, arete: string) =>
  encargado.post('/api/ganaderia/partos', {
    madreId,
    servicioId,
    fecha: '2026-08-10',
    tipo: 'normal',
    crias: [{ sexo: 'hembra', arete }],
  });

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Rotan', usuario: 'propietariorotan', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Vecino', usuario: 'propietariovecino', modulos });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const valor = ['bovino', 'equino', 'asnal', 'mular'];
  expect((await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor })).estado).toBeLessThan(300);
  const permisos = [
    'ganaderia.animales.ver',
    'ganaderia.reproduccion.ver',
    'ganaderia.reproduccion.crear',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Enc', apellidos: 'Deunafinca', permisos });
  fincaPropia = await crearLocalidadDePrueba(encargado, 'ROT-1');
  fincaAjena = await crearLocalidadDePrueba(cuenta.propietario, 'ROT-2');
});

describe('el parto cuando el padre está en una finca que no se ve', () => {
  it('la vaca pare y la cría queda con su padre', async () => {
    const vaca = await alta({ arete: 'V1' });
    const toro = await alta({
      arete: 'T1',
      sexo: 'macho',
      categoria: 'toro',
      proposito: 'reproductor',
      localidadId: fincaAjena,
    });

    const nacido = await parir(vaca, await servida(vaca, toro), 'C1');

    expect(nacido.estado).toBe(201);
    const cria = await cuenta.propietario.get(`${ANIMALES}/${nacido.cuerpo.crias[0].id}`);
    expect(cria.cuerpo).toMatchObject({ especie: 'bovino', padreId: toro });
  });

  it('la yegua servida por un burro de otra finca pare una mula, y otra empresa no lee esa especie', async () => {
    const yegua = await alta({ arete: 'Y1', especie: 'equino', categoria: 'yegua' });
    const burro = await alta({
      arete: 'B1',
      especie: 'asnal',
      categoria: 'garanon',
      sexo: 'macho',
      proposito: 'reproductor',
      localidadId: fincaAjena,
    });
    const servicioId = await servida(yegua, burro);
    const contexto = { empresaId: ajena.empresaId, cuentaId: ajena.cuentaId, recursosAlcanceTotal: [] };
    const usuarioId = (await ajena.propietario.get('/api/sesion')).cuerpo.usuario.id as string;

    const deOtra = await enTransaccionSegura({ ...contexto, usuarioId }, async (tx) => {
      const consulta = sql`select ganaderia.especie_del_toro_del_servicio(${servicioId}) as especie`;
      return (await tx.execute(consulta)).rows;
    });
    const nacido = await parir(yegua, servicioId, 'MU1');

    expect(deOtra).toEqual([{ especie: null }]);
    expect(nacido.estado).toBe(201);
    expect(nacido.cuerpo.crias[0].categoria).toBe('muleto');
  });
});
