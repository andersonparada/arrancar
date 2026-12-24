/**
 * PL-8d, revisión (diseño de Planilla §37.15, decisión 4): cuándo se puede anular un reintegro y que una planilla calculada que
 * ya lo tomó no se aprueba sin volver a calcular.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { autorizarDevolucion, terminarConAutorizacion, crearAutorizador } from './soporte/devolucion-de-embargo.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  embargoDe,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let autorizador: ClienteApi;
const MOTIVO = 'Se registró por equivocación';
const BAJO_MINIMO = { motivoBajoMinimo: 'Jornal de prueba bajo el mínimo' };

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let primeraPlanilla: string;
const descuentos: Record<string, string> = {};

const CAUSAS = ['planilla', 'manual'];
const PRESTAMOS = [...CAUSAS, 'abono', 'despues', 'antes', 'ordinaria', 'complementaria', 'pagado'];

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anular reintegros',
    usuario: 'anularreintegros',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.provisiones.indemnizacion',
    valor: 'ninguna',
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Reintegros',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  autorizador = await crearAutorizador(entorno, cuenta);
  for (const nombre of PRESTAMOS) {
    const clase = ['abono', 'despues'].includes(nombre) ? 'deuda_con_el_patrono' : 'prestamo_de_tercero';
    const cuerpo = prestamoDe(escenario, { clase, cuota: '50.00', montoTotal: '200.00' });
    descuentos[nombre] = (await crearDescuento(cuenta.propietario, cuerpo)).id;
  }
  descuentos['embargo'] = (await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '30.00' }))).id;
  primeraPlanilla = await planillaConDias(cuenta, { escenario, semana: 0 });
  await aprobar(primeraPlanilla);
});

const calcular = async (planillaId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const pedirAprobacion = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);

async function aprobar(planillaId: string): Promise<void> {
  await calcular(planillaId);
  const respuesta = await pedirAprobacion(planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const reintegrar = async (descuentoId: string, monto = '20.00') => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/reintegros`, {
    monto,
    motivo: 'Se descontó de más en la planilla',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

const anular = (descuentoId: string, reintegroId: string) =>
  cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/reintegros/${reintegroId}/anular`, { motivo: MOTIVO });

const terminar = (descuentoId: string) =>
  cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/terminar`, { motivo: 'Se levantó la orden' });

const fechaDeLaNovedad = async (reintegroId: string) => {
  const [fila] = await comoPropietario<{ id: string; fecha: string }>(
    `select n.id, n.fecha::text as fecha from planilla.novedades n
       join planilla.abonos_y_reintegros a on a.novedad_id = n.id where a.id = $1`,
    [reintegroId],
  );
  return fila!;
};

/** La semana (desde el 2026-03-02) que contiene la novedad del reintegro. */
const semanaDe = (fecha: string) => Math.floor((Date.parse(fecha) - Date.UTC(2026, 2, 2)) / (7 * 86_400_000));

const planillaDelReintegro = async (reintegroId: string) =>
  planillaConDias(cuenta, { escenario, semana: semanaDe((await fechaDeLaNovedad(reintegroId)).fecha) });

const lineasDeLaNovedad = async (planillaId: string, novedadId: string) =>
  comoPropietario<{ id: string }>(
    `select l.id from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.novedad_id = $2`,
    [planillaId, novedadId],
  );

describe('el descuento ya cerrado no impide anular un reintegro', () => {
  it.each(CAUSAS)('terminado por %s: se anula y el descuento sigue terminado', async (causa) => {
    const id = descuentos[causa]!;
    const reintegroId = await reintegrar(id);
    await comoPropietario(
      `update planilla.descuentos_programados
          set estado = 'terminado', causa_del_cierre = $2, motivo = 'Cierre de prueba',
              cubierto_en_planilla_id = case when $2 = 'planilla' then $3::uuid end
        where id = $1`,
      [id, causa, primeraPlanilla],
    );

    const respuesta = await anular(id, reintegroId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.estado).toBe('terminado');
  });
});

describe('el descuento cerrado por un abono', () => {
  it('se anula el reintegro y el descuento sigue terminado', async () => {
    const id = descuentos['abono']!;
    const reintegroId = await reintegrar(id);
    const abono = await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/abonos`, {
      monto: (await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.saldo,
      recibidoPor: 'Marta López',
      motivo: 'El trabajador devolvió el dinero',
    });
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);

    const respuesta = await anular(id, reintegroId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.estado).toBe('terminado');
  });
});

describe('la condonación y el reintegro', () => {
  it('condonado después: se rechaza, aunque sea el mismo día', async () => {
    const id = descuentos['despues']!;
    const reintegroId = await reintegrar(id);
    expect((await terminar(id)).estado).toBe(200);

    const respuesta = await anular(id, reintegroId);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('reintegro_ya_condonado');
  });

  it('condonado antes: lo condonado no lo incluyó y se permite', async () => {
    const id = descuentos['antes']!;
    const reintegroId = await reintegrar(id);
    await comoPropietario(
      `insert into planilla.condonaciones (empresa_id, descuento_id, localidad_id, grupo_de_pago_id, origen, fecha, monto,
          motivo, tratamiento, creado_en)
       select empresa_id, id, localidad_id, grupo_de_pago_id, 'corregir', current_date, 10, 'Condonación anterior',
          'solo_avisar', now() - interval '1 day'
         from planilla.descuentos_programados where id = $1`,
      [id],
    );

    const respuesta = await anular(id, reintegroId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});

describe('una planilla calculada que ya tomó el reintegro', () => {
  const rechazoYRecalculo = async (planillaId: string, descuentoId: string, reintegroId: string) => {
    const { id: novedadId } = await fechaDeLaNovedad(reintegroId);
    expect(await lineasDeLaNovedad(planillaId, novedadId)).toHaveLength(1);
    const respuesta = await anular(descuentoId, reintegroId);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

    const rechazo = await pedirAprobacion(planillaId);

    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe(
      'descuentos_cambiados_despues_de_calcular',
    );
    await aprobar(planillaId);
    expect(await lineasDeLaNovedad(planillaId, novedadId)).toHaveLength(0);
    return respuesta.cuerpo as { advertencias: Array<{ codigo: string }> };
  };

  it('ordinaria: se anula y no se aprueba sin volver a calcular', async () => {
    const id = descuentos['ordinaria']!;
    const reintegroId = await reintegrar(id);
    const planillaId = await planillaDelReintegro(reintegroId);
    await calcular(planillaId);

    await rechazoYRecalculo(planillaId, id, reintegroId);
  });

  it('con el descuento terminado (embargo levantado) también, y avisa que queda dinero sin devolver', async () => {
    const id = descuentos['embargo']!;
    await autorizarDevolucion({ solicita: cuenta.propietario, autoriza: autorizador }, id, '30.00');
    await terminarConAutorizacion({ solicita: cuenta.propietario, autoriza: autorizador }, id);
    const reintegroId = await reintegrar(id, '30.00');
    const planillaId = await planillaDelReintegro(reintegroId);
    await calcular(planillaId);

    const anulado = await rechazoYRecalculo(planillaId, id, reintegroId);

    expect(anulado.advertencias.map(({ codigo }) => codigo)).toContain('cobrado_de_mas_sin_devolver');
  });

  it('complementaria: tampoco', async () => {
    const id = descuentos['complementaria']!;
    const base = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${primeraPlanilla}`)).cuerpo;
    const reintegroId = await reintegrar(id);
    const { id: novedadId } = await fechaDeLaNovedad(reintegroId);
    await comoPropietario(`update planilla.novedades set fecha = $2 where id = $1`, [novedadId, base.desde]);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${primeraPlanilla}/complementaria`, {});
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await calcular(creada.cuerpo.id);

    const { id: propia } = await fechaDeLaNovedad(reintegroId);
    expect(await lineasDeLaNovedad(creada.cuerpo.id, propia)).toHaveLength(1);
    expect((await anular(id, reintegroId)).estado).toBe(200);
    const rechazo = await pedirAprobacion(creada.cuerpo.id);

    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe(
      'descuentos_cambiados_despues_de_calcular',
    );
  });

  it('si una planilla aprobada ya lo pagó, se rechaza', async () => {
    const id = descuentos['pagado']!;
    const reintegroId = await reintegrar(id);
    await aprobar(await planillaDelReintegro(reintegroId));

    const respuesta = await anular(id, reintegroId);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('reintegro_ya_pagado');
  });
});
