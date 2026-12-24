import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

/** PL-DIA-3: labores, formas de pago y precios con vigencia. */
const entorno = usarEntornoApi();
const LABORES = '/api/planilla/labores';
const PRECIOS = '/api/planilla/precios-de-labor';
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;
let soloLabores: ClienteApi;
let conMontos: ClienteApi;
let consecutivo = 0;

const labor = (cambios: Record<string, unknown> = {}) => {
  consecutivo += 1;
  return { nombre: `Labor ${consecutivo}`, destinoDelCosto: null, actividad: 'agricola', ...cambios };
};
const forma = (cambios: Record<string, unknown> = {}) => ({ forma: 'destajo', unidad: 'caja', ...cambios });
/** La fecha del día en Guatemala, como la ve el servidor, más esos días. */
const fecha = (dias: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(Date.now() + dias * 86_400_000);
const precio = (formaDeLaborId: string, cambios: Record<string, unknown> = {}) => ({
  formaDeLaborId,
  localidadId: null,
  precio: '12',
  vigenteDesde: fecha(5),
  motivo: null,
  acuerdoFirmadoEn: null,
  ...cambios,
});

async function conForma(cambios: Record<string, unknown> = {}) {
  const creada = await cuenta.propietario.post(LABORES, labor());
  expect(creada.estado).toBe(201);
  const conFormas = await cuenta.propietario.post(`${LABORES}/${creada.cuerpo.id}/formas`, forma(cambios));
  expect(conFormas.estado).toBe(201);
  return { laborId: creada.cuerpo.id as string, formaId: conFormas.cuerpo.formas[0].id as string };
}

async function ponerPrecio(formaId: string, cambios: Record<string, unknown> = {}) {
  const respuesta = await cuenta.propietario.post(PRECIOS, precio(formaId, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

const rastro = (recurso: string, id: string) =>
  comoPropietario<{ accion: string; anterior: unknown }>(
    'select accion, anterior from core.auditoria where recurso = $1 and registro_id = $2 order by creado_en',
    [recurso, id],
  );

/** Hasta PL-DIA-5a no hay días: la función se sustituye un momento para probar lo que hace con su respuesta. */
async function conFuncion(nombre: string, respuesta: string, trabajo: () => Promise<void>) {
  const [original] = await comoPropietario<{ definicion: string }>(
    'select pg_get_functiondef($1::regprocedure) as definicion',
    [`planilla.${nombre}`],
  );
  const sustituta = original!.definicion.replace(
    /AS \$function\$[\s\S]*\$function\$/,
    `AS $function$ ${respuesta} $function$`,
  );
  await comoPropietario(sustituta, []);
  try {
    await trabajo();
  } finally {
    await comoPropietario(original!.definicion, []);
  }
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Labores', usuario: 'propietariolabores', modulos });
  otra = await darDeAltaCuenta(entorno, { nombre: 'Labores ajena', usuario: 'propietariolaboresajena', modulos });
  soloLabores = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Caporal',
    apellidos: 'Sin Precios',
    permisos: ['planilla.labores.ver'],
  });
  conMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Oficina',
    apellidos: 'Con Montos',
    permisos: ['planilla.labores.ver', 'planilla.montos.ver'],
  });
});

afterAll(async () => {
  await comoPropietario('delete from planilla.precios_de_labor', []);
});

describe('labores y formas de pago por API', () => {
  it('se crea la labor con sus formas, se edita, inactiva y queda el rastro', async () => {
    const { laborId, formaId } = await conForma();
    const editada = await cuenta.propietario.put(`${LABORES}/${laborId}`, labor({ peligrosa: true }));
    const inactiva = await cuenta.propietario.post(`${LABORES}/${laborId}/formas/${formaId}/inactivar`);

    expect(editada.cuerpo.peligrosa).toBe(true);
    expect(inactiva.cuerpo.formas[0]).toMatchObject({ activo: false, predeterminada: false, unidad: 'caja' });
    expect((await rastro('planilla.labores', laborId)).map((r) => r.accion)).toEqual(['corregir']);
    expect((await rastro('planilla.labores', formaId)).map((r) => r.accion)).toEqual(['inactivar']);
  });

  it('el nombre no se repite y sin Cultivos no hay trabajo común del campo', async () => {
    const datos = labor();
    await cuenta.propietario.post(LABORES, datos);
    const repetida = await cuenta.propietario.post(LABORES, { ...datos, nombre: datos.nombre.toUpperCase() });
    const comun = await cuenta.propietario.post(LABORES, labor({ destinoDelCosto: 'comun_del_campo' }));

    expect(repetida.estado).toBe(409);
    expect(comun.estado).toBe(400);
    expect(JSON.stringify(comun.cuerpo)).not.toMatch(/cultivo|campo|siembra/i);
  });

  it('se elimina si nadie le puso precio; con precios, aunque estén anulados, no', async () => {
    const sinPrecio = await conForma();
    const conPrecio = await conForma();
    const { precio: puesto } = await ponerPrecio(conPrecio.formaId);
    await cuenta.propietario.post(`${PRECIOS}/${puesto.id}/anular`, { motivo: 'mal escrito' });

    expect((await cuenta.propietario.delete(`${LABORES}/${sinPrecio.laborId}`)).estado).toBe(204);
    expect((await cuenta.propietario.delete(`${LABORES}/${conPrecio.laborId}`)).estado).toBe(409);
    expect((await rastro('planilla.labores', sinPrecio.laborId)).map((r) => r.accion)).toEqual(['eliminar']);
  });

  it('otra empresa no ve ni toca las labores ni los precios', async () => {
    const { laborId, formaId } = await conForma();
    const { precio: puesto } = await ponerPrecio(formaId);
    const ajeno = otra.propietario;

    expect((await ajeno.get(`${LABORES}/${laborId}`)).estado).toBe(404);
    expect((await ajeno.post(`${LABORES}/${laborId}/formas`, forma())).estado).toBe(404);
    expect((await ajeno.post(PRECIOS, precio(formaId))).estado).toBe(404);
    expect((await ajeno.post(`${PRECIOS}/${puesto.id}/anular`, { motivo: 'no es de mi cuenta' })).estado).toBe(404);
    expect((await ajeno.get(PRECIOS)).cuerpo).toEqual([]);
    expect((await ajeno.get(LABORES)).cuerpo).toEqual([]);
  });
});

describe('precios', () => {
  it('rigen por finca o generales, dicen cuánto hace falta y quedan en la auditoría', async () => {
    const { formaId } = await conForma();
    const { precio: puesto, avisos } = await ponerPrecio(formaId, { vigenteDesde: fecha(0) });

    expect(puesto).toMatchObject({ precio: '12.0000', estado: 'vigente', localidadId: null });
    expect(avisos.every((aviso: { codigo: string }) => aviso.codigo === 'unidades_para_el_minimo')).toBe(true);
    expect(await rastro('planilla.precios-de-labor', puesto.id)).toMatchObject([
      { accion: 'crear', anterior: { precioNuevo: '12', precioAnterior: null } },
    ]);
  });

  it('el precio solo se ve con permiso de montos o de precios', async () => {
    const { laborId, formaId } = await conForma();
    await ponerPrecio(formaId, { vigenteDesde: fecha(0) });
    const vigentes = async (cliente: ClienteApi) =>
      (await cliente.get(`${LABORES}/${laborId}`)).cuerpo.formas[0].preciosVigentes;

    expect(await vigentes(soloLabores)).toMatchObject([{ precio: null }]);
    expect(await vigentes(conMontos)).toMatchObject([{ precio: '12.0000' }]);
    expect((await soloLabores.get(PRECIOS)).estado).toBe(403);
    expect((await soloLabores.get(`${PRECIOS}/que-no-alcanzan`)).estado).toBe(403);
    expect((await soloLabores.post(PRECIOS, precio(formaId))).estado).toBe(403);
    expect(JSON.stringify((await soloLabores.get(LABORES)).cuerpo)).not.toContain('12.0000');
  });

  it('bajar pide motivo y solo desde hoy', async () => {
    const { formaId } = await conForma();
    await ponerPrecio(formaId, { vigenteDesde: fecha(-10) });
    const sinMotivo = await cuenta.propietario.post(PRECIOS, precio(formaId, { precio: '11' }));
    const atras = await cuenta.propietario.post(
      PRECIOS,
      precio(formaId, { precio: '11', vigenteDesde: fecha(-3), motivo: 'acordado con todos' }),
    );
    const { avisos } = await ponerPrecio(formaId, { precio: '11', motivo: 'acordado con todos' });

    expect(sinMotivo.cuerpo.error.codigo).toBe('falta_motivo_de_la_rebaja');
    expect(atras.cuerpo.error.codigo).toBe('rebaja_hacia_atras');
    expect(avisos.map((aviso: { codigo: string }) => aviso.codigo)).toContain('rebaja_sin_acuerdo_firmado');
  });

  it('dos cambios de precio a la vez se miden uno contra el otro: nunca queda una rebaja sin motivo', async () => {
    for (let vuelta = 0; vuelta < 4; vuelta += 1) {
      const { formaId } = await conForma();
      await ponerPrecio(formaId, { precio: '10', vigenteDesde: fecha(0) });
      const respuestas = await Promise.all([
        cuenta.propietario.post(PRECIOS, precio(formaId, { precio: '15', vigenteDesde: fecha(5) })),
        cuenta.propietario.post(PRECIOS, precio(formaId, { precio: '12', vigenteDesde: fecha(6) })),
      ]);

      expect(respuestas.map((r) => r.estado === 201).sort()).toEqual([false, true]);
    }
  });

  it('dos precios a la vez desde el mismo día: entra uno', async () => {
    const { formaId } = await conForma();
    const respuestas = await Promise.all(
      ['15', '16'].map((valor) => cuenta.propietario.post(PRECIOS, precio(formaId, { precio: valor }))),
    );

    expect(respuestas.map((r) => r.estado === 201).sort()).toEqual([false, true]);
  });

  it('lo ya anotado en un día no se cambia: ni la forma, ni el precio, ni hacia atrás', async () => {
    const { laborId, formaId } = await conForma();
    const { precio: puesto } = await ponerPrecio(formaId, { vigenteDesde: fecha(0) });
    const cambioDeUnidad = () =>
      cuenta.propietario.put(`${LABORES}/${laborId}/formas/${formaId}`, forma({ unidad: 'quintal' }));

    await conFuncion('forma_de_labor_en_uso(uuid)', 'select true', async () => {
      expect((await cambioDeUnidad()).cuerpo.error.codigo).toBe('forma_de_labor_en_uso');
      const directo = 'update planilla.formas_de_labor set unidad = $1 where id = $2';
      const rechazo = await rechazoDe({}, directo, { parametros: ['saco', formaId], comoDueno: true });
      expect(rechazo?.codigo).toBe('AR010');
    });
    await conFuncion('precio_de_labor_en_uso(uuid)', 'select true', async () => {
      const anulacion = await cuenta.propietario.post(`${PRECIOS}/${puesto.id}/anular`, { motivo: 'mal puesto' });
      expect(anulacion.cuerpo.error.codigo).toBe('precio_de_labor_en_uso');
    });
    await conFuncion('ultimo_dia_con_precio(uuid,uuid,date)', `select date '${fecha(10)}'`, async () => {
      const alza = await cuenta.propietario.post(PRECIOS, precio(formaId, { precio: '20' }));
      expect(alza.cuerpo.error).toMatchObject({ codigo: 'precio_con_trabajo_anotado', detalles: { desde: fecha(11) } });
    });
  });

  it('la aplicación no borra ni corrige un precio en la base', async () => {
    const borrar = await rechazoDe({}, 'delete from planilla.precios_de_labor');
    const corregir = await rechazoDe({}, 'update planilla.precios_de_labor set precio = 1');

    expect([borrar?.codigo, corregir?.codigo]).toEqual(['42501', '42501']);
  });

  it('lista los precios por día que no alcanzan el mínimo de la finca', async () => {
    const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
    const finca = await cuenta.propietario.post('/api/empresas/localidades', {
      codigo: 'LAB-1',
      nombre: 'Finca de las labores',
      tipoId: tipos[0]!.id,
      codigoEstablecimientoSat: null,
      nombreComercialSat: null,
      departamentoCodigo: '01',
      municipioCodigo: '01',
      direccion: 'Zona 1',
      activo: true,
    });
    const { formaId } = await conForma({ forma: 'dia', unidad: null, usaJornalDeLaPersona: false });
    const { avisos } = await ponerPrecio(formaId, {
      precio: '50',
      vigenteDesde: fecha(0),
      localidadId: finca.cuerpo.id,
    });
    const cortos = (await cuenta.propietario.get(`${PRECIOS}/que-no-alcanzan`)).cuerpo;

    expect(avisos.map((aviso: { codigo: string }) => aviso.codigo)).toEqual(['precio_bajo_el_minimo']);
    expect(cortos).toContainEqual(
      expect.objectContaining({ formaDeLaborId: formaId, precio: '50.0000', localidadNombre: 'Finca de las labores' }),
    );
  });
});

describe('permisos de la migración', () => {
  it('los recibe quien tenía conceptos.editar y montos.ver en el mismo rol, no sumando dos', async () => {
    const roles = async (nombre: string, permisos: string[]) =>
      (await cuenta.propietario.post('/api/roles', { nombre, permisos })).cuerpo.id as string;
    const ambos = await roles('Los dos', ['planilla.conceptos.editar', 'planilla.montos.ver']);
    const solo = await roles('Solo conceptos', ['planilla.conceptos.editar']);
    const sql = await readFile(
      new URL('../modulos/planilla/migraciones/0105_pl_dia_3_protecciones.sql', import.meta.url),
      'utf8',
    );
    const insercion = sql.split('--> statement-breakpoint').find((parte) => parte.includes('core.rol_permisos'))!;
    await comoPropietario(insercion, []);
    const cuantos = async (rolId: string) =>
      (await comoPropietario("select 1 from core.rol_permisos where rol_id = $1 and permiso like '%labor%'", [rolId]))
        .length;

    expect([await cuantos(ambos), await cuantos(solo)]).toEqual([7, 0]);
  });
});
