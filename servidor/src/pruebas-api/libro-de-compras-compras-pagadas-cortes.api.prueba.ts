/**
 * LC-DP en cortes pasados y sobre lo que recogió la apertura: la factura anulada después del corte sigue contando hasta
 * el día en que se anuló, y quitar un pago que la apertura ya traía deja su partida contraria. Las pruebas van en orden.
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
const antes: Record<'quitada' | 'anulada', string> = { quitada: '', anulada: '' };
// La empresa arranca antes que su contabilidad: lo de junio lo recoge la apertura.
const INICIO_DE_LA_EMPRESA = '2026-05-01';
const INICIO = '2026-07-01';
const AGOSTO = '2026-08-31';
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

const PAGADA = { situacion: 'pagada', forma: 'efectivo' };

beforeAll(async () => {
  const base = await prepararEscenario(entorno, 'pagadascortes', ['terceros', 'libro-de-compras', 'contabilidad']);
  e = { ...base, cuentas: undefined as never };
  const carga = `/api/empresas/${base.cuenta.empresaId}/carga-inicial`;
  await exito(base.cuenta.propietario.put(carga, { fechaDeInicio: INICIO_DE_LA_EMPRESA }));
  await exito(base.cuenta.propietario.post(`${carga}/cerrar`, { motivo: 'Sin saldos que cargar' }));
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: base.cuenta.empresaId });
  await exito(
    entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
      ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
    }),
  );
  antes.quitada = await registrar('2026-06-10', PAGADA);
  antes.anulada = await registrar('2026-06-11', PAGADA);
  await registrar('2026-06-12', { situacion: 'pendiente' });
  e = { ...base, cuentas: await iniciarContabilidad(base, INICIO, 'posterior') };
  for (const [rol, codigo] of [
    ['efectivo_de_compras_pagadas', '1.4'],
    ['apertura_por_regularizar', '1.5'],
    ['puente_de_apertura', '1.6'],
  ] as const) {
    cuentas[rol] = await cuentaDeDetalle(codigo, rol);
    await enlazarRol(e, { rol, llave: null, cuentaId: cuentas[rol]! });
  }
  await exito(propietario().post('/api/contabilidad/inicio/aperturas', null));
});

/** Cuánto mueve el mayor (debe menos haber, en centavos) de Proveedores y de la transitoria al hacer algo. */
async function movimiento(hacer: () => Promise<unknown>) {
  const ids = [e.cuentas.proveedores, cuentas.apertura_por_regularizar!];
  const saldos = () => Promise.all(ids.map(saldoDeLaCuenta));
  const previos = await saldos();
  await hacer();
  const [proveedores, transitoria] = (await saldos()).map((saldo, i) => saldo - previos[i]!);
  return { proveedores, transitoria };
}

async function proveedoresAl(corte: string) {
  const cuerpo = await exito(propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));
  return (cuerpo.comparadas as Array<Record<string, string>>).find(({ cuenta }) => cuenta === '1.1 Proveedores')!;
}

const pendientesDeContabilidad = () =>
  consultar(
    `select nombre, error_codigo from contabilidad.hechos where empresa_id = $1 and estado in ('pendiente', 'con_error')`,
    [e.cuenta.empresaId],
  );

const anular = (documentoId: string, causa: string, extra: Record<string, unknown> = {}) =>
  exito(propietario().post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, { causa, motivo: 'Prueba', ...extra }));

describe('quitar o anular un pago que la apertura ya había recogido', () => {
  it('al quitarlo vuelve la deuda a Proveedores contra la transitoria', async () => {
    const { pagos } = await exito(propietario().get(`${RUTA_DOCUMENTOS}/${antes.quitada}/pagos`));

    const cambio = await movimiento(() =>
      exito(propietario().post(`/api/libro-de-compras/pagos/${pagos[0].id}/quitar`, { motivo: 'No se pagó' })),
    );

    expect(cambio).toEqual({ proveedores: -112_000, transitoria: 112_000 });
    expect(await pendientesDeContabilidad()).toEqual([]);
    expect(await proveedoresAl(HOY)).toMatchObject({ sinExplicar: '0.00' });
  });

  it('anular la factura con «Nunca se pagó» no deja deuda en Proveedores', async () => {
    const cambio = await movimiento(() =>
      anular(antes.anulada, 'error_de_captura', { dinero: { respuesta: 'nunca_se_pago' } }),
    );

    expect(cambio.proveedores).toBe(0);
    expect(await pendientesDeContabilidad()).toEqual([]);
    expect(await proveedoresAl(HOY)).toMatchObject({ sinExplicar: '0.00' });
  });
});

describe('una factura anulada después de un corte ya pasado', () => {
  /** Lo que queda sin explicar al corte de agosto y a hoy (arrastra lo de las pruebas de arriba). */
  const sinExplicar = async () => [(await proveedoresAl(AGOSTO)).sinExplicar, (await proveedoresAl(HOY)).sinExplicar];

  it.each(['error_de_captura', 'fel_anulada_por_el_emisor'])('anulada por %s, no descuadra el corte', async (causa) => {
    const id = await registrar('2026-08-10', { situacion: 'pendiente' });
    const previo = await sinExplicar();

    await anular(id, causa);

    expect(await sinExplicar()).toEqual(previo);
  });
});
