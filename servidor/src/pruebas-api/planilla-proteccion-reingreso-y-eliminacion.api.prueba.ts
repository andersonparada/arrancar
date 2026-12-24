import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import type { EscenarioDeTrabajadores } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let verYEditar: ClienteApi;
let sinVer: ClienteApi;

const RUTA = '/api/planilla/trabajadores';
const AVISO = { fechaDeAviso: '2026-06-01', fechaDeCertificacion: '2026-06-10', fechaProbableDeParto: '2026-11-01' };
const seccion = (id: string) => `${RUTA}/${id}/embarazo-y-lactancia`;
const terminar = (cliente: ClienteApi, id: string, cuerpo: Record<string, unknown>) =>
  cliente.post(`${RUTA}/${id}/terminar`, { fechaDeFin: '2026-12-20', confirmoSinInamovilidad: true, ...cuerpo });

const entradasDe = (proteccionId: string, accion: string) =>
  comoPropietario<{ recurso: string; anterior: Record<string, unknown>; usuario_id: string | null }>(
    'select recurso, anterior, usuario_id from core.auditoria where registro_id = $1 and accion = $2',
    [proteccionId, accion],
  );

async function nuevoTrabajador(): Promise<string> {
  const alta = await cuenta.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return alta.cuerpo.trabajador.id as string;
}

async function protegida(): Promise<{ id: string; proteccionId: string }> {
  const id = await nuevoTrabajador();
  const respuesta = await verYEditar.post(seccion(id), AVISO);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { id, proteccionId: respuesta.cuerpo.id as string };
}

/** Autoriza el despido en la relación vieja, la termina con él y reingresa a la persona en otra relación. */
async function reingresada(): Promise<{ id: string; proteccionId: string }> {
  const { id, proteccionId } = await protegida();
  await verYEditar.post(`${seccion(id)}/${proteccionId}/autorizar`, {
    juzgado: 'Juzgado Primero de Trabajo',
    expediente: '01234-2026-00001',
    fechaDeAutorizacion: '2026-12-05',
  });
  const fin = await terminar(sinVer, id, { causaDeFin: 'despido_justificado', fechaDeFin: '2026-12-10' });
  expect(fin.estado, JSON.stringify(fin.cuerpo)).toBe(200);
  const base = altaDeTrabajador(escenario);
  const reingreso = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
    relacion: { ...base.relacion, fechaDeInicio: '2026-12-12', fechaDeFinEstimada: '2027-03-01' },
    condicion: base.condicion,
  });
  expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
  return { id, proteccionId };
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reingreso y eliminacion',
    usuario: 'propietarioreingreso',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  const base = [
    'planilla.trabajadores.ver',
    'planilla.trabajadores.editar',
    'planilla.trabajadores.eliminar',
    'empresas.localidades.ver-todas',
    'planilla.grupos-de-pago.ver-todos',
  ];
  verYEditar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Ver',
    apellidos: 'Reingreso',
    permisos: [...base, 'planilla.embarazo-y-lactancia.ver', 'planilla.embarazo-y-lactancia.editar'],
  });
  sinVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Reingreso',
    permisos: base,
  });
});

describe('el reingreso de una persona con un registro de la relación anterior (§34.17)', () => {
  it('el registro viejo protege la relación nueva, su autorización no vale y registrar en la nueva no se rechaza', async () => {
    const { id, proteccionId } = await reingresada();

    const sinAutorizacion = await terminar(sinVer, id, { causaDeFin: 'despido_injustificado' });
    const conLaVieja = await terminar(sinVer, id, { causaDeFin: 'despido_justificado' });
    const nuevo = await verYEditar.post(seccion(id), {
      fechaDeAviso: '2026-12-12',
      fechaDeCertificacion: '2026-12-12',
    });

    expect([sinAutorizacion.estado, sinAutorizacion.cuerpo.error.codigo]).toEqual([
      422,
      'terminacion_con_proteccion_registrada',
    ]);
    expect([conLaVieja.estado, conLaVieja.cuerpo.error.codigo]).toEqual([422, 'terminacion_con_proteccion_registrada']);
    expect(await entradasDe(proteccionId, 'intento_de_terminar')).toHaveLength(2);
    expect(nuevo.estado, JSON.stringify(nuevo.cuerpo)).toBe(201);
    const seccionActual = await verYEditar.get(seccion(id));
    expect(seccionActual.cuerpo.protecciones).toHaveLength(2);
  });
});

/** Una novedad de ausencia, escrita como dueño de la base: basta para que la base impida borrar la ficha. */
async function conNovedad(trabajadorId: string): Promise<void> {
  await comoPropietario(
    `insert into planilla.novedades (empresa_id, trabajador_id, localidad_id, grupo_de_pago_id, fecha, clase, motivo_de_ausencia, cantidad)
     select r.empresa_id, r.trabajador_id, r.localidad_id, r.grupo_de_pago_id, '2026-12-02', 'ausencia', 'injustificada', 1
       from planilla.relaciones_laborales r where r.trabajador_id = $1`,
    [trabajadorId],
  );
}

async function conDescuento(trabajadorId: string): Promise<void> {
  const terceroId = await crearTerceroDePrueba(cuenta.propietario, `Acreedor de ${trabajadorId.slice(-8)}`);
  const escenarioDelPrestamo = { trabajadorId, terceroId } as never;
  await crearDescuento(cuenta.propietario, prestamoDe(escenarioDelPrestamo, { fechaDeInicio: '2026-12-02' }));
}

const intentosDeEliminar = (trabajadorId: string) =>
  comoPropietario<{ id: string }>(
    "select id from core.auditoria where accion = 'intento_de_eliminar' and anterior->>'trabajadorId' = $1",
    [trabajadorId],
  );

describe('eliminar la ficha con novedades o descuentos no delata la protección (§34.18 nº 1)', () => {
  const casos = [
    { causa: 'una novedad', agregar: conNovedad },
    { causa: 'un descuento programado', agregar: conDescuento },
  ];

  it.each(casos)(
    'con $causa, protegida o no, la respuesta es idéntica y solo la protegida deja rastro',
    async (caso) => {
      const protegidaConCausa = await protegida();
      const libre = await nuevoTrabajador();
      await caso.agregar(protegidaConCausa.id);
      await caso.agregar(libre);

      const conProteccion = await sinVer.delete(`${RUTA}/${protegidaConCausa.id}`);
      const sinProteccion = await sinVer.delete(`${RUTA}/${libre}`);

      expect([conProteccion.estado, conProteccion.cuerpo.error.codigo]).toEqual([
        422,
        'trabajador_con_registros_que_conservar',
      ]);
      expect(sinProteccion.estado).toBe(conProteccion.estado);
      expect(sinProteccion.cuerpo).toEqual(conProteccion.cuerpo);
      expect(await intentosDeEliminar(protegidaConCausa.id)).toHaveLength(1);
      expect(await intentosDeEliminar(libre)).toHaveLength(0);
      expect((await cuenta.propietario.get(`${RUTA}/${libre}`)).estado).toBe(200);
      expect((await cuenta.propietario.get(`${RUTA}/${protegidaConCausa.id}`)).estado).toBe(200);
    },
  );

  it('sin ninguna causa la ficha se elimina, y con la protección sin otra causa sigue rechazándose', async () => {
    const libre = await nuevoTrabajador();
    const { id } = await protegida();

    const eliminada = await sinVer.delete(`${RUTA}/${libre}`);
    const rechazada = await sinVer.delete(`${RUTA}/${id}`);

    expect(eliminada.estado).toBeLessThan(300);
    expect(rechazada.cuerpo.error.codigo).toBe('trabajador_con_registros_que_conservar');
  });
});

describe('eliminar la ficha no sirve de oráculo (§34.17)', () => {
  it('el rechazo por protección deja intento_de_eliminar, sin datos médicos', async () => {
    const { id, proteccionId } = await protegida();

    const rechazo = await sinVer.delete(`${RUTA}/${id}`);

    expect([rechazo.estado, rechazo.cuerpo.error.codigo]).toEqual([422, 'trabajador_con_registros_que_conservar']);
    expect(JSON.stringify(rechazo.cuerpo)).not.toMatch(/embarazo|lactancia/i);
    const [intento] = await entradasDe(proteccionId, 'intento_de_eliminar');
    expect(intento).toMatchObject({ recurso: 'planilla.embarazo-y-lactancia', anterior: { trabajadorId: id } });
    expect(intento?.usuario_id).not.toBeNull();
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(200);
  });

  it('el código es el mismo que el de otra causa y el límite se comparte con la terminación (la 11 es 429)', async () => {
    const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Limitado',
      apellidos: 'Eliminador',
      permisos: ['planilla.trabajadores.ver', 'planilla.trabajadores.editar', 'planilla.trabajadores.eliminar'],
    });
    const id = '8f1d9b1e-0000-4000-8000-000000000002';

    const estados: number[] = [];
    for (let i = 0; i < 5; i += 1) estados.push((await terminar(limitado, id, { causaDeFin: 'fallecimiento' })).estado);
    for (let i = 0; i < 6; i += 1) estados.push((await limitado.delete(`${RUTA}/${id}`)).estado);

    expect(estados.slice(0, 10).every((estado) => estado !== 429)).toBe(true);
    expect(estados[10]).toBe(429);
  });
});
