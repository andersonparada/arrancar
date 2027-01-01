/**
 * LC-DP con meses cerrados y con el inicio: corregir, quitar o anular un pago de un mes cerrado no deja diferencias en
 * ningún corte, y lo pagado antes del inicio no deja deuda en Proveedores. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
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
const INICIO = '2026-07-01';
const CORTES = ['2026-07-31', '2026-08-31', '2026-09-30', HOY];
const EFECTIVO = { forma: 'efectivo' };
const PAGADA = { situacion: 'pagada', ...EFECTIVO };
const pagadas: Record<'corregida' | 'quitada' | 'anulada', string> = { corregida: '', quitada: '', anulada: '' };
const propietario = () => e.cuenta.propietario;

async function exito(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

const registrar = async (fecha: string, pago: Record<string, unknown>) => {
  const documento = documentoDePrueba(e, {
    ...{ destino: 'libro-de-compras', fechaEmision: fecha, fechaRecepcion: fecha },
    pago,
  });
  return (await exito(propietario().post(RUTA_DOCUMENTOS, documento))).documento.id as string;
};

const cuentaDeDetalle = async (codigo: string, nombre: string) =>
  (
    await exito(
      propietario().post('/api/contabilidad/cuentas', {
        ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
        ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
      }),
    )
  ).id as string;

beforeAll(async () => {
  const base = await prepararEscenario(entorno, 'pagadascerrado', ['terceros', 'libro-de-compras', 'contabilidad']);
  e = { ...base, cuentas: undefined as never };
  const carga = `/api/empresas/${base.cuenta.empresaId}/carga-inicial`;
  await exito(base.cuenta.propietario.put(carga, { fechaDeInicio: INICIO }));
  e = { ...base, cuentas: await iniciarContabilidad(base, INICIO) };
  for (const [rol, codigo] of [
    ['efectivo_de_compras_pagadas', '1.4'],
    ['banco_de_compras_pagadas', '1.5'],
    ['apertura_por_regularizar', '1.6'],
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
});

const pendientesDeContabilidad = () =>
  consultar(
    `select nombre, error_codigo from contabilidad.hechos where empresa_id = $1 and estado in ('pendiente', 'con_error')`,
    [e.cuenta.empresaId],
  );

/** Lo que la cuadratura de Proveedores deja sin explicar en cada corte. */
async function sinExplicar() {
  const resultado: string[] = [];
  for (const corte of CORTES) {
    const cuerpo = await exito(propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));
    const comparadas = cuerpo.comparadas as Array<Record<string, string>>;
    resultado.push(comparadas.find(({ cuenta }) => cuenta === '1.1 Proveedores')!.sinExplicar!);
  }
  return resultado;
}

const CUADRA = CORTES.map(() => '0.00');

const pagoDe = async (documentoId: string) =>
  (await exito(propietario().get(`${RUTA_DOCUMENTOS}/${documentoId}/pagos`))).pagos[0].id as string;

const quitar = async (documentoId: string) =>
  exito(
    propietario().post(`/api/libro-de-compras/pagos/${await pagoDe(documentoId)}/quitar`, { motivo: 'No se pagó' }),
  );

/** Cuánto mueven el mayor Proveedores y las cuentas del dinero al hacer algo. */
async function movimiento(hacer: () => Promise<unknown>) {
  const ids = [e.cuentas.proveedores, cuentas.efectivo_de_compras_pagadas!, cuentas.banco_de_compras_pagadas!];
  const saldos = () => Promise.all(ids.map(saldoDeLaCuenta));
  const previos = await saldos();
  await hacer();
  const [proveedores, efectivo, banco] = (await saldos()).map((saldo, i) => saldo - previos[i]!);
  return { proveedores, efectivo, banco };
}

describe('lo pagado antes del inicio, registrado sin la apertura armada', () => {
  it('asienta la compra y su pago: no queda deuda en Proveedores', async () => {
    const cambio = await movimiento(() => registrar('2026-06-28', PAGADA));

    expect(cambio).toEqual({ proveedores: 0, efectivo: 0, banco: 0 });
    expect(await saldoDeLaCuenta(cuentas.apertura_por_regularizar!)).toBe(-112_000);
    expect(await sinExplicar()).toEqual(CUADRA);
  });

  it('al quitar ese pago vuelve la deuda a Proveedores', async () => {
    const id = await registrar('2026-06-29', PAGADA);

    const cambio = await movimiento(() => quitar(id));

    expect(cambio).toEqual({ proveedores: -112_000, efectivo: 0, banco: 0 });
    expect(await pendientesDeContabilidad()).toEqual([]);
    expect(await sinExplicar()).toEqual(CUADRA);
  });
});

describe('el pago de un mes ya cerrado', () => {
  beforeAll(async () => {
    for (const nombre of ['corregida', 'quitada', 'anulada'] as const)
      pagadas[nombre] = await registrar('2026-08-10', PAGADA);
    for (const mes of [7, 8]) await exito(cerrarMes(propietario(), mes, { motivo: 'Prueba' }));
  });

  it('al corregirlo, la baja y el pago nuevo caen en el primer día abierto', async () => {
    const pagoId = await pagoDe(pagadas.corregida);

    const cambio = await movimiento(() =>
      exito(
        propietario().post(`/api/libro-de-compras/pagos/${pagoId}/corregir`, {
          ...{ datos: { forma: 'banco' }, motivo: 'Fue por banco' },
        }),
      ),
    );

    expect(cambio).toEqual({ proveedores: 0, efectivo: 112_000, banco: -112_000 });
    const fechas = await consultar<{ fecha: string }>(
      `select distinct fecha::text as fecha from contabilidad.partidas
        where empresa_id = $1 and estado = 'contabilizada' and fecha_del_hecho = '2026-08-10' and fecha > '2026-08-31'`,
      [e.cuenta.empresaId],
    );
    expect(fechas).toEqual([{ fecha: '2026-09-01' }]);
    expect(await sinExplicar()).toEqual(CUADRA);
  });

  it('al quitarlo, ningún corte queda con diferencia', async () => {
    const cambio = await movimiento(() => quitar(pagadas.quitada));

    expect(cambio).toEqual({ proveedores: -112_000, efectivo: 112_000, banco: 0 });
    expect(await sinExplicar()).toEqual(CUADRA);
  });

  it('al anular la factura con «Nunca se pagó», tampoco', async () => {
    const cambio = await movimiento(() =>
      exito(
        propietario().post(`${RUTA_DOCUMENTOS}/${pagadas.anulada}/anular`, {
          ...{ causa: 'fel_anulada_por_el_emisor', motivo: 'Prueba', dinero: { respuesta: 'nunca_se_pago' } },
        }),
      ),
    );

    expect(cambio).toEqual({ proveedores: 0, efectivo: 112_000, banco: 0 });
    expect(await pendientesDeContabilidad()).toEqual([]);
    expect(await sinExplicar()).toEqual(CUADRA);
  });
});
