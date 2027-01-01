/**
 * LC-DP: corregir conserva lo entregado, la nota descontada no se borra, quitar el pago de una factura anulada no deja
 * saldos, y lo pagado antes de la factura o del inicio cuadra al cerrar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  configurarEmpresa,
  consultar,
  documentoDePrueba,
  prepararEscenario,
  registrarProveedor,
  nitValido,
  RUTA_DOCUMENTOS,
} from './soporte/escenario-de-documentos.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import { enlazarRol, iniciarContabilidad, type EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeHechos;
let perdidas: string;
const INICIO = '2026-07-01';
const EFECTIVO = { forma: 'efectivo' };
const propietario = () => e.cuenta.propietario;

const cuentaDeDetalle = async (codigo: string, nombre: string) => {
  const respuesta = await propietario().post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
    ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

beforeAll(async () => {
  const base = await prepararEscenario(entorno, 'pagadascorrige', ['terceros', 'libro-de-compras', 'contabilidad']);
  const carga = await base.cuenta.propietario.put(`/api/empresas/${base.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: INICIO,
  });
  expect(carga.estado).toBe(200);
  e = { ...base, cuentas: await iniciarContabilidad(base, INICIO) };
  perdidas = await cuentaDeDetalle('1.6', 'Pérdidas no deducibles');
  await enlazarRol(e, { rol: 'perdidas_no_deducibles', llave: null, cuentaId: perdidas });
  for (const [rol, codigo] of [
    ['efectivo_de_compras_pagadas', '1.4'],
    ['compras_pagadas_por_aclarar', '1.5'],
  ] as const) {
    await enlazarRol(e, { rol, llave: null, cuentaId: await cuentaDeDetalle(codigo, rol) });
  }
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const encendida = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
    ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
  });
  expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
});

async function exito(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

const registrar = async (cambios: Record<string, unknown>) => {
  const documento = documentoDePrueba(e, {
    ...{ destino: 'libro-de-compras', fechaEmision: '2026-09-10', fechaRecepcion: '2026-09-10' },
    ...cambios,
  });
  return (await exito(propietario().post(RUTA_DOCUMENTOS, documento))).documento.id as string;
};

const pagosDe = (documentoId: string) => exito(propietario().get(`${RUTA_DOCUMENTOS}/${documentoId}/pagos`));

const corregir = (pagoId: string, datos: Record<string, unknown>) =>
  exito(propietario().post(`/api/libro-de-compras/pagos/${pagoId}/corregir`, { datos, motivo: 'Otro dato' }));

const nota = (facturaId: string, total: string, dinero?: Record<string, unknown>) =>
  documentoDePrueba(e, {
    ...{ tipo: 'nota_de_credito', destino: 'libro-de-compras', documentoAfectadoId: facturaId, dinero },
    ...{ fechaEmision: '2026-09-11', fechaRecepcion: '2026-09-11' },
    lineas: [{ conceptoId: e.conceptoId, total }],
  });

/** Debe menos haber de la cuenta, en quetzales, con todo lo que la contabilidad ha asentado. */
async function saldoDe(cuentaId: string): Promise<number> {
  const [fila] = await consultar<{ saldo: string }>(
    `select coalesce(sum(l.debe - l.haber), 0)::text as saldo from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada'`,
    [cuentaId],
  );
  return Number(fila!.saldo);
}

describe('pagado antes de la factura', () => {
  it('el auxiliar de Proveedores cuadra al cortar entre las dos fechas', async () => {
    await registrar({
      ...{ fechaEmision: '2026-08-05', fechaRecepcion: '2026-08-05' },
      pago: { situacion: 'pagada', ...EFECTIVO, fecha: '2026-07-15' },
    });

    const revision = await revisar(propietario(), 7, 2026);

    const codigos = revision.hallazgos.map((h: { codigo: string }) => h.codigo);
    expect(codigos).not.toContain('cuadratura_con_diferencia');
  });
});

describe('lo pagado antes del inicio en «No sé todavía»', () => {
  it('no impide cerrar el año', async () => {
    await registrar({
      ...{ fechaEmision: '2026-03-15', fechaRecepcion: '2026-03-15' },
      pago: { situacion: 'pagada', forma: 'por_aclarar' },
    });

    const cierre = await exito(propietario().post('/api/contabilidad/ejercicios/2026/cierre/revision', {}));

    expect(JSON.stringify(cierre)).not.toContain('falta aclarar con qué se pagaron');
  });
});

describe('corregir un pago después de una nota de crédito', () => {
  it('conserva lo entregado y lo que el proveedor debe', async () => {
    const id = await registrar({ pago: { situacion: 'pagada', ...EFECTIVO } });
    await exito(propietario().post(RUTA_DOCUMENTOS, nota(id, '1120.00', { respuesta: 'pendiente' })));
    const { pagos } = await pagosDe(id);

    await corregir(pagos[0].id, { ...EFECTIVO, fecha: '2026-09-12' });

    expect(await pagosDe(id)).toMatchObject({ saldo: '-1120.00', pagos: [{ monto: '1120.00' }] });
  });

  it('la nota que un pago ya descontó no se elimina', async () => {
    const id = await registrar({ pago: { situacion: 'pendiente' } });
    const creada = await exito(propietario().post(RUTA_DOCUMENTOS, nota(id, '112.00')));
    await exito(propietario().post(`${RUTA_DOCUMENTOS}/${id}/pagos`, EFECTIVO));

    const { cuerpo } = await propietario().delete(`${RUTA_DOCUMENTOS}/${creada.documento.id}`);

    expect(cuerpo.error?.codigo, JSON.stringify(cuerpo)).toBe('quite_primero_el_pago');
  });
});

describe('el pago de una factura anulada con la retención que absorbió la empresa', () => {
  it('se corrige y se quita sin dejar saldos en Proveedores ni en Pérdidas', async () => {
    await configurarEmpresa(e.cuenta, { esAgenteDeRetencionIsr: true });
    const { proveedorId } = await registrarProveedor(e.cuenta, 'Simplificado', {
      secciones: { 'libro-de-compras': { regimenIsr: 'opcional_simplificado' } },
    });
    const antes = { proveedores: await saldoDe(e.cuentas.proveedores), perdidas: await saldoDe(perdidas) };
    const id = await registrar({
      ...{ proveedorId, nitEmisor: nitValido('2000001') },
      lineas: [{ conceptoId: e.conceptoId, total: '11200.00' }],
      pago: { situacion: 'pagada', ...EFECTIVO, sinRetener: ['isr'], tratoDeLaRetencion: 'absorbida' },
    });
    await exito(
      propietario().post(`${RUTA_DOCUMENTOS}/${id}/anular`, {
        ...{ causa: 'error_de_captura', motivo: 'Mal anotada', dinero: { respuesta: 'pendiente' } },
      }),
    );
    expect(await saldoDe(perdidas)).toBe(antes.perdidas);

    const { pagos } = await pagosDe(id);
    const corregido = await corregir(pagos[0].id, {
      ...{ ...EFECTIVO, sinRetener: ['isr'], tratoDeLaRetencion: 'absorbida' },
    });
    expect(await saldoDe(perdidas)).toBe(antes.perdidas);
    await exito(propietario().post(`/api/libro-de-compras/pagos/${corregido.pagoId}/quitar`, { motivo: 'No se pagó' }));

    expect(await saldoDe(perdidas)).toBe(antes.perdidas);
    expect(await saldoDe(e.cuentas.proveedores)).toBe(antes.proveedores);
  });
});
