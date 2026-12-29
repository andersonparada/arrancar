/**
 * CT-ORI-s: una compra de una puente (activos fijos o inventario), ya declarada, descartada y anulada. Se reversa y la
 * puente sigue igual a su auxiliar en el mes de la compra y en el de la anulación.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularDocumento, descartar as descartarDelInventario } from './soporte/escenario-de-causa-del-descarte.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { HOY, instalarDestinoFalso, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  enlazar as enlazarInventario,
  prepararHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { declarar, diaDe } from './soporte/escenario-de-periodos.js';
import {
  comprar,
  descartar,
  enElInstante,
  enlazar,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { lineaDeInventario, registrarDocumento } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();

const cuentaPorRectificar = { codigo: '1.9', nombre: 'IVA por rectificar' };

describe('compra de un activo de febrero, declarada y anulada en marzo', () => {
  let p: EmpresaDePuente;
  let rectificar: string;

  beforeAll(async () => {
    instalarDestinoFalso();
    p = await prepararPuente(entorno, 'declaradapuente', { sinCompraPrevia: true });
    rectificar = await crearCuentaDeDetalle(p.e.cuenta.propietario, cuentaPorRectificar);
    await enlazar(p, 'iva_por_rectificar', { cuentaId: rectificar });
  });

  async function diferenciasDeLaPuente(mes: number): Promise<string[]> {
    const respuesta = await p.e.cuenta.propietario.post(`${deMes(mes, 2026)}/revision`);
    exigir(respuesta);
    return (respuesta.cuerpo.hallazgos as { mensaje: string }[])
      .filter(({ mensaje }) => mensaje.includes('1.1 Puente de compras de activos'))
      .map(({ mensaje }) => mensaje);
  }

  it.each([
    ['en febrero', '2026-02-20T18:00:00.000Z'],
    ['en marzo', '2026-03-02T18:00:00.000Z'],
  ])('descartada %s: la puente cuadra y no queda nada en el gasto', async (_cuando, instante) => {
    const { documentoId, lineaId } = await comprar(p, { fecha: '2026-02-10' });
    exigir(await declarar(p.e.cuenta.propietario, '2026-02-01'));
    await descartar(p, lineaId, instante);

    await enElInstante('2026-03-05T18:00:00.000Z', () => anularDocumento(p.e.cuenta.propietario, documentoId));

    expect(await diferenciasDeLaPuente(2)).toEqual([]);
    expect(await diferenciasDeLaPuente(3)).toEqual([]);
    expect(await saldoDeLaCuenta(p.cuentas.puente)).toBe(0);
    expect(await saldoDeLaCuenta(p.cuentas.gasto)).toBe(0);
    expect((await saldoDeLaCuenta(p.cuentas.iva)) + (await saldoDeLaCuenta(rectificar))).toBe(0);
  });
});

describe('compra de inventario declarada, sin la marca y anulada', () => {
  it('se reversan la compra y el cambio de marca: la puente y el gasto quedan en cero', async () => {
    const M = primerDiaDelMes(-2);
    const h = await prepararHechosDeInventarios(entorno, 'declaradainventario');
    const rectificar = await crearCuentaDeDetalle(h.propietario, cuentaPorRectificar);
    expect((await enlazarInventario(h.propietario, 'iva_por_rectificar', { cuentaId: rectificar })).estado).toBe(200);
    const fechas = { fechaEmision: diaDe(M), fechaRecepcion: diaDe(M) };
    const compra = await registrarDocumento(h.e, { ...fechas, lineas: [lineaDeInventario(h.e)] });
    expect((await declarar(h.propietario, M)).estado).toBe(200);
    await descartarDelInventario(h, compra.lineaIds[0]!);

    await anularDocumento(h.propietario, compra.documentoId);

    const saldos = await Promise.all((['puente', 'gasto', 'proveedores', 'iva'] as const).map(h.saldo));
    expect(saldos).toEqual([0, 0, 0, 12_000]);
    expect(await saldoDeLaCuenta(rectificar)).toBe(-12_000);
    const cuadraturas = await h.propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`);
    const { comparadas } = cuadraturas.cuerpo as { comparadas: { sinExplicar: string }[] };
    expect(comparadas.map(({ sinExplicar }) => Number(sinExplicar))).toEqual(comparadas.map(() => 0));
    expect(await h.hechosConError()).toEqual([]);
  });
});
