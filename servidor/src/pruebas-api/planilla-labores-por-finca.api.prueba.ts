import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

/** PL-DIA-3: los precios por finca, con el usuario que no tiene todas asignadas. */
const entorno = usarEntornoApi();
const LABORES = '/api/planilla/labores';
const PRECIOS = '/api/planilla/precios-de-labor';
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let norte: string;
let sur: string;
let formaId: string;

const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(Date.now());
const precio = (cambios: Record<string, unknown>) => ({
  formaDeLaborId: formaId,
  localidadId: null,
  precio: '12',
  vigenteDesde: HOY,
  motivo: null,
  acuerdoFirmadoEn: null,
  ...cambios,
});

async function crearFinca(codigo: string): Promise<string> {
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const creada = await cuenta.propietario.post('/api/empresas/localidades', {
    codigo,
    nombre: `Finca ${codigo}`,
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: '01',
    municipioCodigo: '01',
    direccion: 'Zona 1',
    activo: true,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

async function crearForma(): Promise<string> {
  const labor = { nombre: 'Corte por finca', destinoDelCosto: null, actividad: 'agricola' };
  const creada = await cuenta.propietario.post(LABORES, labor);
  const forma = { forma: 'destajo', unidad: 'caja' };
  const conFormas = await cuenta.propietario.post(`${LABORES}/${creada.cuerpo.id}/formas`, forma);
  expect(conFormas.estado).toBe(201);
  return conFormas.cuerpo.formas[0].id as string;
}

/** Un usuario con permiso de ver y anular precios, que solo tiene asignada la finca Norte. */
async function crearEncargadoDeNorte(): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'De Norte',
    permisos: ['planilla.precios-de-labor.ver', 'planilla.precios-de-labor.anular'],
  });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [norte],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  return usuario;
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Fincas', usuario: 'propietariofincas', modulos });
  [norte, sur] = [await crearFinca('ANU-1'), await crearFinca('ANU-2')];
  formaId = await crearForma();
  expect((await cuenta.propietario.post(PRECIOS, precio({}))).estado).toBe(201);
  encargado = await crearEncargadoDeNorte();
});

afterAll(async () => {
  await comoPropietario('delete from planilla.precios_de_labor', []);
});

describe('precios por finca', () => {
  it('uno menor que el general es una rebaja y pide motivo', async () => {
    const menor = await cuenta.propietario.post(PRECIOS, precio({ precio: '8', localidadId: sur }));

    expect(menor.cuerpo.error.codigo).toBe('falta_motivo_de_la_rebaja');
  });

  it('el de una finca no lo anula quien no la tiene asignada', async () => {
    const puesto = (await cuenta.propietario.post(PRECIOS, precio({ precio: '13', localidadId: sur }))).cuerpo.precio;
    const anulacion = await encargado.post(`${PRECIOS}/${puesto.id}/anular`, { motivo: 'no es mi finca' });

    expect(anulacion.estado).toBe(404);
    expect((await cuenta.propietario.get(PRECIOS)).cuerpo).toContainEqual(
      expect.objectContaining({ id: puesto.id, estado: 'vigente' }),
    );
  });
});
