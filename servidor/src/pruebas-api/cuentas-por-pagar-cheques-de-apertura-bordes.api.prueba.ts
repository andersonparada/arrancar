/**
 * AP-7 (QA): bordes de ligar y desligar un posfechado de apertura: doble clic, el mismo cheque a dos facturas, montos
 * cero o negativos, facturas partidas, desligar dos veces a la vez y que el saldo de la factura cuadre en cada paso.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  fichaDelCargo,
  INICIO,
  ligarCheque,
  movimientoEnBase,
  posfechado,
  saldoEnContrasena,
} from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpchequeaperturabordes');
  const fijada = await e
    .propietario()
    .put(`/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio: INICIO });
  expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
});

const cheque = (monto = '600.00', fecha = haceDias(-10)) =>
  posfechado(e, { monto, fecha, beneficiario: 'Proveedor Uno' });

describe('doble clic y cheque repetido', () => {
  it('el mismo cheque ligado a dos facturas a la vez: uno pasa y el otro se rechaza, y el saldo cuadra', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargoA = await saldoEnContrasena(e, proveedor);
    const cargoB = await saldoEnContrasena(e, proveedor);
    const { movimientoId } = await cheque();

    const [a, b] = await Promise.all([
      ligarCheque(e, { proveedor, movimientoId, cargoId: cargoA, monto: '600.00' }),
      ligarCheque(e, { proveedor, movimientoId, cargoId: cargoB, monto: '600.00' }),
    ]);

    expect(
      [a.estado, b.estado].filter((x) => x === 201),
      JSON.stringify([a.cuerpo, b.cuerpo]),
    ).toHaveLength(1);
    expect([a.estado, b.estado].every((x) => x < 500)).toBe(true);
    const comprometido = [await fichaDelCargo(e, cargoA), await fichaDelCargo(e, cargoB)].map((f) => f.comprometido);
    expect(comprometido.sort()).toEqual(['0.00', '600.00']);
  });

  it('desligar dos veces a la vez: una anula y la otra se rechaza sin error de servidor', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargoId = await saldoEnContrasena(e, proveedor);
    const { movimientoId } = await cheque();
    const pago = await ligarCheque(e, { proveedor, movimientoId, cargoId, monto: '600.00' });
    const ruta = `${RUTA_DE_PAGOS}/${pago.cuerpo.id}/desligar`;

    const [a, b] = await Promise.all([
      e.propietario().post(ruta, { motivo: 'Doble clic' }),
      e.propietario().post(ruta, { motivo: 'Doble clic' }),
    ]);

    expect(
      [a.estado, b.estado].filter((x) => x === 200),
      JSON.stringify([a.cuerpo, b.cuerpo]),
    ).toHaveLength(1);
    expect([a.estado, b.estado].every((x) => x < 500)).toBe(true);
    expect((await fichaDelCargo(e, cargoId)).saldo).toBe('700.00');
  });
});

describe('montos que no sirven', () => {
  it.each(['0.00', '-600.00', '599.99', '600.01', 'abc', ''])(
    'liga con el monto «%s»: se rechaza sin guardar nada',
    async (monto) => {
      const proveedor = await e.mundo.unProveedor();
      const cargoId = await saldoEnContrasena(e, proveedor);
      const { movimientoId } = await cheque();

      const respuesta = await ligarCheque(e, { proveedor, movimientoId, cargoId, monto });

      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
      expect(respuesta.estado).toBeLessThan(500);
      expect((await movimientoEnBase(movimientoId)).documento_de_origen_id).toBeNull();
      expect((await fichaDelCargo(e, cargoId)).saldo).toBe('700.00');
    },
  );

  it('sin aplicaciones o con la misma factura repetida se rechaza', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargoId = await saldoEnContrasena(e, proveedor);
    const { movimientoId } = await cheque();

    const vacio = await ligarCheque(e, { proveedor, movimientoId, cargoId, monto: '600.00' }, { aplicaciones: [] });
    const repetida = await ligarCheque(
      e,
      { proveedor, movimientoId, cargoId, monto: '300.00' },
      {
        aplicaciones: [
          { cargoId, monto: '300.00' },
          { cargoId, monto: '300.00' },
        ],
      },
    );

    expect(vacio.estado).toBeGreaterThanOrEqual(400);
    expect(vacio.estado).toBeLessThan(500);
    expect(repetida.estado, JSON.stringify(repetida.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(repetida.estado).toBeLessThan(500);
  });
});

describe('un cheque pagando dos facturas', () => {
  it('el reparto 400 + 200 cuadra con el cheque de 600 y cada factura baja lo suyo', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargoA = await saldoEnContrasena(e, proveedor);
    const cargoB = await saldoEnContrasena(e, proveedor);
    const { movimientoId } = await cheque();

    const respuesta = await ligarCheque(
      e,
      { proveedor, movimientoId, cargoId: cargoA, monto: '400.00' },
      {
        aplicaciones: [
          { cargoId: cargoA, monto: '400.00' },
          { cargoId: cargoB, monto: '200.00' },
        ],
      },
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect((await fichaDelCargo(e, cargoA)).comprometido).toBe('400.00');
    expect((await fichaDelCargo(e, cargoB)).comprometido).toBe('200.00');
  });

  it('pasarse del saldo de la factura (cheque de 800 contra una deuda de 700) se rechaza', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargoId = await saldoEnContrasena(e, proveedor);
    const { movimientoId } = await cheque('800.00');

    const respuesta = await ligarCheque(e, { proveedor, movimientoId, cargoId, monto: '800.00' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
    expect((await fichaDelCargo(e, cargoId)).saldo).toBe('700.00');
  });
});
