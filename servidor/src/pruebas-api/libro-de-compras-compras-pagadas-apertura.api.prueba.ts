/**
 * LC-DP con la contabilidad iniciada desde la carga: lo anterior al inicio lo asienta su propia partida en él, así que la
 * apertura no vuelve a poner en Proveedores lo que se debe ni deja deudor lo ya pagado. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  consultar,
  documentoDePrueba,
  HOY,
  prepararEscenario,
  RUTA_DOCUMENTOS,
} from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, type EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeHechos;
const cuentas: Record<string, string> = {};
const facturas: Record<'pendiente' | 'pagada' | 'conNota' | 'anticipada', string> = {
  ...{ pendiente: '', pagada: '', conNota: '', anticipada: '' },
};
const INICIO = '2026-07-01';
const PAGADA = { situacion: 'pagada', forma: 'efectivo' };
const propietario = () => e.cuenta.propietario;

async function exito(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

async function registrar(fecha: string, cambios: Record<string, unknown>) {
  const documento = documentoDePrueba(e, {
    ...{ destino: 'libro-de-compras', fechaEmision: fecha, fechaRecepcion: fecha },
    ...cambios,
  });
  return (await exito(propietario().post(RUTA_DOCUMENTOS, documento))).documento.id as string;
}

const cuentaDeDetalle = async (codigo: string, nombre: string) =>
  (
    await exito(
      propietario().post('/api/contabilidad/cuentas', {
        ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
        ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
      }),
    )
  ).id as string;

async function prepararContabilidad() {
  const base = await prepararEscenario(entorno, 'pagadasapertura', ['terceros', 'libro-de-compras', 'contabilidad']);
  e = { ...base, cuentas: undefined as never };
  const carga = `/api/empresas/${base.cuenta.empresaId}/carga-inicial`;
  await exito(propietario().put(carga, { fechaDeInicio: INICIO }));
  e = { ...base, cuentas: await iniciarContabilidad(base, INICIO) };
  for (const [rol, codigo] of [
    ['efectivo_de_compras_pagadas', '1.4'],
    ['apertura_por_regularizar', '1.5'],
    ['puente_de_apertura', '1.6'],
  ] as const) {
    cuentas[rol] = await cuentaDeDetalle(codigo, rol);
    await enlazarRol(e, { rol, llave: null, cuentaId: cuentas[rol]! });
  }
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: base.cuenta.empresaId });
  await exito(
    entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
      ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
    }),
  );
  return carga;
}

beforeAll(async () => {
  const carga = await prepararContabilidad();
  facturas.pendiente = await registrar('2026-06-28', { pago: { situacion: 'pendiente' } });
  facturas.pagada = await registrar('2026-06-28', { pago: PAGADA });
  facturas.conNota = await registrar('2026-06-27', { pago: { situacion: 'pendiente' } });
  await registrar('2026-06-29', {
    ...{ tipo: 'nota_de_credito', documentoAfectadoId: facturas.conNota },
    lineas: [{ conceptoId: e.conceptoId, total: '112.00' }],
  });
  facturas.anticipada = await registrar('2026-07-02', { pago: { ...PAGADA, fecha: '2026-06-30' } });
  await exito(propietario().post(`${carga}/cerrar`, { motivo: 'Sin más saldos que cargar' }));
});

const proveedores = () => saldoDeLaCuenta(e.cuentas.proveedores);

/** Lo que la cuadratura de Proveedores deja sin explicar al inicio y a hoy. */
async function sinExplicar() {
  const resultado: string[] = [];
  for (const corte of [INICIO, HOY]) {
    const cuerpo = await exito(propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));
    const comparadas = cuerpo.comparadas as Array<Record<string, string>>;
    resultado.push(comparadas.find(({ cuenta }) => cuenta === '1.1 Proveedores')!.sinExplicar!);
  }
  return resultado;
}

const CUADRA = ['0.00', '0.00'];

describe('las facturas anteriores al inicio, con la apertura armada', () => {
  it('Proveedores queda con lo que se debe una sola vez: la pendiente y la de la nota', async () => {
    expect(await proveedores()).toBe(-(112_000 + 100_800));
    expect(await sinExplicar()).toEqual(CUADRA);
  });

  it('la apertura solo pone el anticipo de la factura emitida después del inicio', async () => {
    expect(await saldoDeLaCuenta(cuentas.puente_de_apertura!)).toBe(-112_000);
  });

  it('no queda ningún hecho pendiente ni con error', async () => {
    const pendientes = await consultar(
      `select nombre, error_codigo from contabilidad.hechos where empresa_id = $1 and estado in ('pendiente', 'con_error')`,
      [e.cuenta.empresaId],
    );
    expect(pendientes).toEqual([]);
  });

  it('al quitar el pago de la pagada antes del inicio vuelve la deuda una sola vez', async () => {
    const previo = await proveedores();
    const { pagos } = await exito(propietario().get(`${RUTA_DOCUMENTOS}/${facturas.pagada}/pagos`));

    await exito(propietario().post(`/api/libro-de-compras/pagos/${pagos[0].id}/quitar`, { motivo: 'No se pagó' }));

    expect((await proveedores()) - previo).toBe(-112_000);
    expect(await sinExplicar()).toEqual(CUADRA);
  });
});
