/**
 * MM-C4, corrección de la revisión: las filas en moneda extranjera de R1, R2 y R5 traen el tipo del corte y su equivalente en
 * quetzales (§7.4.7); las de quetzales los traen nulos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { aCentavos, deCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import '../modulos/core/contratos/contabilidad.contratos.js';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const R = '/api/cuentas-por-pagar/reportes';
const TIPO = 7.5;
const entorno = usarEntornoApi();
let d: PagosEnDolares;
let saldoEnDolares: string;

const aQuetzales = (monto: string) => deCentavos(Math.round(aCentavos(monto) * TIPO));
const ver = async (ruta: string) => {
  const respuesta = await d.e.propietario().get(`${R}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};
const deLaMoneda = (filas: { moneda: string }[], moneda: string) => filas.find((fila) => fila.moneda === moneda);

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmfil');
  const { proveedor, cargo } = await d.proveedorConCargo('1120.00', 'USD');
  await d.cargo(proveedor, { total: '1000.00', moneda: 'GTQ' });
  saldoEnDolares = (await d.e.propietario().get(`/api/cuentas-por-pagar/documentos/${cargo}`)).cuerpo.saldo;
}, 120_000);

describe('equivalente en quetzales por fila', () => {
  it('R2: el cargo en dólares trae el tipo y su equivalente; el de quetzales, nulos', async () => {
    const { filas } = await ver('documentos');

    expect(deLaMoneda(filas, 'USD')).toMatchObject({
      tipoDeCambio: '7.5',
      equivalenteEnQuetzales: aQuetzales(saldoEnDolares),
    });
    expect(deLaMoneda(filas, 'GTQ')).toMatchObject({ tipoDeCambio: null, equivalenteEnQuetzales: null });
  });

  it('R1: las filas de la sección en dólares traen su equivalente; las de quetzales, nulos', async () => {
    const r1 = await ver('saldos-por-proveedor');

    const fila = r1.extranjeras[0].acreedores[0];
    expect(fila).toMatchObject({ tipoDeCambio: '7.5', equivalenteEnQuetzales: aQuetzales(fila.saldoNeto) });
    expect(r1.acreedores[0]).toMatchObject({ tipoDeCambio: null, equivalenteEnQuetzales: null });
  });

  it('R5: la contraseña en dólares trae su equivalente', async () => {
    const { filas } = await ver('contrasenas-por-pagar?pagoPrometidoHasta=2100-01-01');

    expect(deLaMoneda(filas, 'USD')).toMatchObject({
      tipoDeCambio: '7.5',
      equivalenteEnQuetzales: aQuetzales(saldoEnDolares),
    });
  });
});
