/**
 * LC-DP: aclarar con un movimiento de Bancos de otra fecha. Proveedores bajó con la partida del «No sé todavía», así que
 * el auxiliar cuenta el pago en ese mes; y si el movimiento es anterior al inicio, «por aclarar» se vacía igual.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { documentoDePrueba, prepararEscenario, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  iniciarContabilidad,
  RUTA_DE_PARTIDAS,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
const INICIO = '2026-07-01';
let e: EscenarioDeHechos;
let cuentaBancariaId: string;
let conceptoId: string;
let porAclarar: string;
let apertura: string;

async function exito(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

const propietario = () => e.cuenta.propietario;

async function enlazarCuenta(codigo: string, rol: string, llave: string | null = null): Promise<string> {
  const { id } = await exito(
    propietario().post('/api/contabilidad/cuentas', {
      ...{ codigo, nombre: rol, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
      ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
    }),
  );
  await enlazarRol(e, { rol, llave, cuentaId: id });
  return id as string;
}

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'bancos', 'contabilidad'];
  const base = await prepararEscenario(entorno, 'pagadasaclarar', modulos);
  await exito(
    base.cuenta.propietario.put(`/api/empresas/${base.cuenta.empresaId}/carga-inicial`, { fechaDeInicio: INICIO }),
  );
  e = { ...base, cuentas: await iniciarContabilidad(base, INICIO) };
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Principal', '5000.00');
  conceptoId = await conceptoGeneral(propietario());
  porAclarar = await enlazarCuenta('1.4', 'compras_pagadas_por_aclarar');
  apertura = await enlazarCuenta('1.5', 'apertura_por_regularizar');
  await enlazarCuenta('1.6', 'cuenta_bancaria', cuentaBancariaId);
  await enlazarCuenta('1.7', 'concepto_bancario', conceptoId);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await exito(
    entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
      ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
    }),
  );
});

/** Anota la factura como «No sé todavía» y la aclara con un débito del banco de la fecha dada. */
async function aclararConDebito(fechaDeLaFactura: string, fechaDelDebito: string): Promise<string> {
  const documento = documentoDePrueba(e, {
    ...{ destino: 'libro-de-compras', fechaEmision: fechaDeLaFactura, fechaRecepcion: fechaDeLaFactura },
    pago: { situacion: 'pagada', forma: 'por_aclarar' },
  });
  const { id } = (await exito(propietario().post(RUTA_DOCUMENTOS, documento))).documento;
  const { pagos } = await exito(propietario().get(`${RUTA_DOCUMENTOS}/${id}/pagos`));
  const debito = await exito(
    propietario().post('/api/bancos/notas', {
      ...{ cuentaBancariaId, tipo: 'debito', fecha: fechaDelDebito, monto: '1120.00', conceptoId },
      ...{ referencia: null, beneficiario: null, observaciones: null },
    }),
  );
  const aclarado = await exito(
    propietario().post(`/api/libro-de-compras/pagos/${pagos[0].id}/aclarar`, {
      ...{ forma: 'banco', movimientoBancarioId: debito.id },
    }),
  );
  return aclarado.pagoId as string;
}

describe('aclarar con un movimiento de otro mes', () => {
  it('el auxiliar de Proveedores cuadra al cortar en el mes del pago original', async () => {
    await aclararConDebito('2026-09-30', '2026-10-05');

    const { comparadas } = await exito(propietario().get('/api/contabilidad/reportes/cuadraturas?corte=2026-09-30'));

    const proveedores = comparadas.find(({ cuenta }: { cuenta: string }) => cuenta === '1.1 Proveedores');
    expect(proveedores, JSON.stringify(comparadas)).toMatchObject({ sinExplicar: '0.00' });
  });

  it('con un cheque anterior al inicio, vacía «por aclarar» contra la apertura', async () => {
    const pagoId = await aclararConDebito('2026-07-02', '2026-06-28');

    const origen = `origenModulo=libro-de-compras.pagos&origenDocumentoId=${pagoId}`;
    const { elementos } = await exito(propietario().get(`${RUTA_DE_PARTIDAS}?${origen}`));
    const partida = await exito(propietario().get(`${RUTA_DE_PARTIDAS}/${elementos[0]?.id}`));

    expect(partida).toMatchObject({
      fecha: '2026-07-02',
      lineas: [
        { cuentaId: porAclarar, debe: '1120.00' },
        { cuentaId: apertura, haber: '1120.00' },
      ],
    });
  });
});
