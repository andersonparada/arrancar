/**
 * La causa del descarte de una compra sin crédito fiscal (INV-5d, pruebas 12 y 13), medida en el mayor: la transitoria o
 * el gasto reciben el costo completo, y el IVA no acreditable con cuenta propia solo aparece con «Es un gasto». Con la
 * base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { descartar, devolver } from './soporte/escenario-de-causa-del-descarte.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, nitValido, registrarProveedor } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import {
  lineaDeInventario,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const FECHAS = { fechaEmision: '2025-12-20', fechaRecepcion: '2025-12-20' };
let h: EscenarioDeHechosDeInventarios;
let cuentaDelIva: string;

/** Puente, transitoria, gasto, IVA crédito, proveedores e IVA no acreditable: saldos en centavos, deudor positivo. */
async function saldos(): Promise<number[]> {
  const nombres = ['puente', 'apertura', 'gasto', 'iva', 'proveedores'] as const;
  return Promise.all([...nombres.map(h.saldo), saldoDeLaCuenta(cuentaDelIva)]);
}

const desde = (antes: number[], despues: number[]) => despues.map((saldo, i) => saldo - antes[i]!);

/** Descarta con la causa la compra que arma `comprar`, y la devuelve; lo que cambió desde antes de comprarla. */
async function descartarYDevolver(causa: string, comprar: () => Promise<string>) {
  const antes = await saldos();
  const lineaId = await comprar();
  await descartar(h, lineaId, causa);
  const descartada = desde(antes, await saldos());
  await devolver(h, lineaId);
  return { descartada, devuelta: desde(antes, await saldos()) };
}

const DEVUELTA = [112_000, 0, 0, 0, -112_000, 0];

async function comprarSinCredito(cambios: Record<string, unknown> = {}): Promise<string> {
  const documento = await registrarDocumento(h.e, { ...FECHAS, lineas: [lineaDeInventario(h.e)], ...cambios });
  return documento.lineaIds[0]!;
}

/** Una empresa nueva con su cuenta para el IVA no acreditable (sin enlazar). */
async function preparar(usuario: string, antesDeIniciar?: (e: EscenarioDeRecepciones) => Promise<void>) {
  h = await prepararHechosDeInventarios(entorno, usuario, { antesDeIniciar });
  cuentaDelIva = await crearCuentaDeDetalle(h.propietario, {
    ...{ codigo: '6.7', nombre: 'IVA no acreditable', resultados: true },
  });
}

/** El régimen se fija antes de iniciar la contabilidad: después ya no se deja cambiar. */
const prepararEmpresaPequena = () =>
  preparar('causaempresapequena', (e) =>
    configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' }),
  );

describe('factura de un proveedor pequeño contribuyente', () => {
  beforeAll(() => preparar('causasincredito'));

  it.each([
    { causa: 'saldos_iniciales', esperado: [0, 112_000, 0, 0, -112_000, 0] },
    { causa: 'gasto', esperado: [0, 0, 112_000, 0, -112_000, 0] },
  ])('con la causa $causa lleva el total de la factura', async ({ causa, esperado }) => {
    const proveedor = await registrarProveedor(h.e.cuenta, `Pequeño ${causa}`, {
      secciones: { 'libro-de-compras': { regimenIva: 'pequeno_contribuyente' } },
    });
    const nitEmisor = nitValido(causa === 'gasto' ? '4100002' : '4100001');

    const { descartada, devuelta } = await descartarYDevolver(causa, () =>
      comprarSinCredito({ proveedorId: proveedor.proveedorId, nitEmisor, tipo: 'factura_pequeno_contribuyente' }),
    );

    expect(descartada).toEqual(esperado);
    expect(devuelta).toEqual(DEVUELTA);
  });
});

describe('empresa sin crédito fiscal', () => {
  beforeAll(prepararEmpresaPequena);

  it.each([
    { causa: 'saldos_iniciales', esperado: [0, 112_000, 0, 0, -112_000, 0] },
    { causa: 'gasto', esperado: [0, 0, 112_000, 0, -112_000, 0] },
  ])('sin cuenta propia para el IVA, con la causa $causa va junto al costo', async ({ causa, esperado }) => {
    const { descartada, devuelta } = await descartarYDevolver(causa, () => comprarSinCredito());

    expect(descartada).toEqual(esperado);
    expect(devuelta).toEqual(DEVUELTA);
  });

  it.each([
    { causa: 'saldos_iniciales', esperado: [0, 112_000, 0, 0, -112_000, 0] },
    { causa: 'gasto', esperado: [0, 0, 100_000, 0, -112_000, 12_000] },
  ])('con cuenta propia para el IVA no acreditable, con la causa $causa', async ({ causa, esperado }) => {
    expect((await enlazar(h.propietario, 'iva_no_acreditable', { cuentaId: cuentaDelIva })).estado).toBe(200);

    const { descartada, devuelta } = await descartarYDevolver(causa, () => comprarSinCredito());

    expect(descartada).toEqual(esperado);
    expect(devuelta).toEqual(DEVUELTA);
    expect(await h.hechosConError()).toEqual([]);
  });
});
