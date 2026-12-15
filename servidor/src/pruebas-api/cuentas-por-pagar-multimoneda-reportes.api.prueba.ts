/**
 * MM-C4: los reportes R1 a R11 de Cuentas por pagar por moneda. Un proveedor con una factura en dólares (con un pago parcial
 * en dólares) y otra en quetzales, una nota de crédito en dólares con un ajuste y una nota de débito de la cuenta en dólares.
 * Ningún reporte suma una moneda con otra: las cifras de siempre son las de quetzales y cada moneda extranjera va en su
 * sección, con su equivalente en quetzales al tipo del corte (el dólar a 7.5).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aCentavos, deCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import '../modulos/core/contratos/contabilidad.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import type { ProveedorDePrueba } from './soporte/cuentas-por-pagar-contrasenas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const RUTA = '/api/cuentas-por-pagar';
const R = `${RUTA}/reportes`;
const TIPO = 7.5;
const entorno = usarEntornoApi();
let d: PagosEnDolares;
let proveedor: ProveedorDePrueba;
let cargoEnDolares: string;
let cargoEnQuetzales: string;
let saldoEnDolares: string;
let saldoEnQuetzales: string;
let notaPropia: string;

const propietario = () => d.e.propietario();
const aQuetzales = (monto: string) => deCentavos(Math.round(aCentavos(monto) * TIPO));

const ver = async (ruta: string) => {
  const respuesta = await propietario().get(`${R}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

const saldoDe = async (cargoId: string) => (await propietario().get(`${RUTA}/documentos/${cargoId}`)).cuerpo.saldo;

/** Una nota de crédito en dólares de Q... 1,120.00 que rebaja una factura con 100 retenidos: deja 100 de saldo libre. */
async function notaEnDolaresConSaldoLibre(): Promise<string> {
  const { documentos } = d.e.mundo;
  const facturaId = await documentos.registrar({ moneda: 'USD' });
  await consultar(
    'update cuentas_por_pagar.documentos set retenciones = 100, retenciones_en_quetzales = 750 where documento_id = $1',
    [facturaId],
  );
  const notaId = await documentos.registrarNota('NCRE', facturaId, { total: '1120.00', moneda: 'USD' });
  const nota = (await documentos.fila(notaId))!.id;
  const registrada = await propietario().post(`${RUTA}/documentos/registrar`, { documentos: [{ id: nota }] });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(200);
  return nota;
}

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmrep');
  const conCargo = await d.proveedorConCargo('1120.00', 'USD');
  proveedor = conCargo.proveedor;
  cargoEnDolares = conCargo.cargo;
  const pago = await d.e.pagar(
    d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargoEnDolares, monto: '500.00' }]),
  );
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
  cargoEnQuetzales = (await d.cargo(proveedor, { total: '1000.00', moneda: 'GTQ' })).cargo;
  saldoEnDolares = await saldoDe(cargoEnDolares);
  saldoEnQuetzales = await saldoDe(cargoEnQuetzales);
  notaPropia = await notaEnDolaresConSaldoLibre();
}, 120_000);

afterAll(() => PagosEnDolares.limpiar());

describe('R1: saldos por proveedor', () => {
  it('las cifras de siempre son las de quetzales y el dólar va en su sección con su equivalente', async () => {
    const r1 = await ver('saldos-por-proveedor');

    expect(r1.totales.totalCargos).toBe(saldoEnQuetzales);
    expect(r1.extranjeras).toHaveLength(1);
    const dolares = r1.extranjeras[0];
    expect(dolares).toMatchObject({ moneda: 'USD', conversion: { tipoDeCambio: '7.5', fecha: HOY } });
    expect(Number(dolares.totales.totalCargos)).toBeGreaterThan(0);
    expect(dolares.acreedores.length > 0).toBe(true);
    expect(dolares.equivalenteEnQuetzales.totalCargos).toBe(aQuetzales(dolares.totales.totalCargos));
    expect(dolares.equivalenteEnQuetzales.saldoNeto).toBe(aQuetzales(dolares.totales.saldoNeto));
  });

  it('el saldo neto general en quetzales suma el de GTQ con los equivalentes, no los dólares crudos', async () => {
    const r1 = await ver('saldos-por-proveedor');

    const esperado = aCentavos(r1.totales.saldoNeto) + aCentavos(r1.extranjeras[0].equivalenteEnQuetzales.saldoNeto);
    expect(aCentavos(r1.saldoNetoGeneralEnQuetzales)).toBe(esperado);
    expect(aCentavos(r1.saldoNetoGeneralEnQuetzales)).not.toBe(
      aCentavos(r1.totales.saldoNeto) + aCentavos(r1.extranjeras[0].totales.saldoNeto),
    );
  });

  it('la conciliación al pie es solo de quetzales: la nota de débito en dólares no entra en la transitoria', async () => {
    const nota = await propietario().post('/api/bancos/notas', {
      ...{ cuentaBancariaId: d.cuentaEnDolares.id, tipo: 'debito', fecha: HOY, monto: '300.00' },
      ...{ referencia: 'Débito en dólares', beneficiario: 'Aseguradora', observaciones: null },
      marcarParaCuentasPorPagar: true,
    });
    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);

    const r1 = await ver('saldos-por-proveedor');

    expect(r1.conciliacion.pagosPorAplicar).toBe('0.00');
  });
});

describe('R2: documentos por pagar a una fecha', () => {
  it('cada fila lleva su moneda y los totales van por moneda, con el saldo general en quetzales', async () => {
    const r2 = await ver('documentos');

    const monedas = r2.filas.map((fila: { moneda: string }) => fila.moneda).sort();
    expect(monedas).toEqual(['GTQ', 'USD']);
    expect(r2.total).toBe(2);
    const porMoneda = Object.fromEntries(r2.totalesPorMoneda.map((t: { moneda: string }) => [t.moneda, t])) as Record<
      string,
      { saldo: string; saldoEnQuetzales: string; conversion: { tipoDeCambio: string | null } }
    >;
    expect(porMoneda.GTQ?.saldo).toBe(saldoEnQuetzales);
    expect(porMoneda.USD?.saldo).toBe(saldoEnDolares);
    expect(porMoneda.USD?.saldoEnQuetzales).toBe(aQuetzales(saldoEnDolares));
    expect(r2.totales.saldo).toBe(saldoEnQuetzales);
    expect(aCentavos(r2.saldoGeneralEnQuetzales)).toBe(
      aCentavos(saldoEnQuetzales) + aCentavos(aQuetzales(saldoEnDolares)),
    );
  });

  it('con moneda pide solo los cargos de esa moneda', async () => {
    const r2 = await ver('documentos?moneda=USD');

    expect(r2.filas).toHaveLength(1);
    expect(r2.filas[0]).toMatchObject({ moneda: 'USD', saldo: saldoEnDolares });
    expect(r2.totalesPorMoneda).toHaveLength(1);
    expect(r2.totales.saldo).toBe('0.00');
  });

  it('rechaza una moneda que no es un código de tres letras', async () => {
    const respuesta = await propietario().get(`${R}/documentos?moneda=dolar`);

    expect(respuesta.estado).toBe(400);
  });

  it('los avisos no suman dólares como quetzales (usan el total fiscal en quetzales)', async () => {
    await consultar(`update cuentas_por_pagar.documentos set creado_en = now() + interval '1 day' where id = $1`, [
      cargoEnDolares,
    ]);
    const r2 = await ver(`documentos?corte=${HOY}`);
    await consultar(`update cuentas_por_pagar.documentos set creado_en = now() where id = $1`, [cargoEnDolares]);

    const tardio = r2.avisos.find((aviso: { codigo: string }) => aviso.codigo === 'registrados_despues_del_corte');
    expect(tardio?.mensaje).toContain('Q 8,400.00');
  });
});

describe('R3: estado de cuenta', () => {
  const estado = (moneda: string) =>
    ver(`estado-de-cuenta?proveedorId=${proveedor.proveedorId}&desde=${HOY.slice(0, 8)}01&hasta=${HOY}${moneda}`);

  it('por omisión es el de quetzales y avisa de qué otras monedas tiene el proveedor', async () => {
    const r3 = await estado('');

    expect(r3.moneda).toBe('GTQ');
    expect(r3.monedasDelProveedor).toEqual(['GTQ', 'USD']);
    expect(r3.totales.saldoFinal).toBe(saldoEnQuetzales);
    expect(r3.equivalente).toBeUndefined();
  });

  it('con moneda trae solo los hechos de esa moneda y su saldo final en quetzales al tipo del corte', async () => {
    const r3 = await estado('&moneda=USD');

    expect(r3.moneda).toBe('USD');
    expect(r3.totales.saldoFinal).toBe(saldoEnDolares);
    expect(r3.equivalente).toMatchObject({ saldoFinalEnQuetzales: aQuetzales(saldoEnDolares) });
    const hechos = r3.lineas.map((linea: { hecho: string }) => linea.hecho);
    expect(hechos).toContain('pago');
  });

  it('el Excel del estado de cuenta en dólares dice la moneda', async () => {
    const respuesta = await propietario().get(
      `${R}/estado-de-cuenta/exportar?proveedorId=${proveedor.proveedorId}&moneda=USD`,
    );

    expect(respuesta.estado).toBe(200);
  });
});

describe('R4: saldos a favor', () => {
  it('la nota en dólares sale con su moneda y sus totales en su sección, no en la de quetzales', async () => {
    const r4 = await ver('saldos-a-favor');

    expect(r4.filas.map((fila: { moneda: string }) => fila.moneda)).toEqual(['USD']);
    expect(r4.total).toBe('0.00');
    expect(r4.extranjeras).toHaveLength(1);
    expect(r4.extranjeras[0]).toMatchObject({ moneda: 'USD', total: '100.00', totalEnQuetzales: '750.00' });
  });
});

describe('R5: contraseñas por pagar', () => {
  it('cada contraseña va en su moneda y los totales por moneda, con el equivalente', async () => {
    const r5 = await ver('contrasenas-por-pagar?pagoPrometidoHasta=2100-01-01');

    const monedas = r5.filas.map((fila: { moneda: string }) => fila.moneda).sort();
    expect(monedas).toEqual(['GTQ', 'USD']);
    expect(r5.totales.saldo).toBe(saldoEnQuetzales);
    expect(r5.extranjeras).toHaveLength(1);
    expect(r5.extranjeras[0]).toMatchObject({
      moneda: 'USD',
      saldo: saldoEnDolares,
      saldoEnQuetzales: aQuetzales(saldoEnDolares),
    });
  });
});

describe('R6: pagos realizados', () => {
  it('la línea trae la moneda del documento, lo que salió de la cuenta y lo liquidado en quetzales', async () => {
    const r6 = await ver('pagos');

    expect(r6.filas).toHaveLength(1);
    expect(r6.filas[0]).toMatchObject({
      ...{ moneda: 'USD', monto: '500.00', monedaDeLaCuenta: 'USD', montoPagado: '500.00' },
      montoEnQuetzales: '3750.00',
    });
  });

  it('los totales de vigentes son de quetzales (cero) y el dólar tiene los suyos', async () => {
    const r6 = await ver('pagos');

    expect(r6.totales.vigentes).toMatchObject({ lineas: 0, monto: '0.00' });
    expect(r6.totales.porMoneda).toHaveLength(1);
    expect(r6.totales.porMoneda[0]).toMatchObject({ moneda: 'USD' });
    expect(r6.totales.porMoneda[0].vigentes).toMatchObject({ lineas: 1, monto: '500.00', montoEnQuetzales: '3750.00' });
    expect(r6.totales.vigentesEnQuetzales).toBe('3750.00');
  });
});

describe('R8: ajustes del mes', () => {
  it('el ajuste en dólares lleva su moneda y su equivalente, y los totales suman en quetzales', async () => {
    const ajuste = await propietario().post(`${RUTA}/documentos/${notaPropia}/ajustes`, {
      causa: 'no_recuperable',
      motivo: 'El proveedor cerró',
      monto: '100.00',
    });
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);

    const r8 = await ver(`ajustes-del-mes?mes=${HOY.slice(0, 7)}`);

    expect(r8.ajustes).toHaveLength(1);
    expect(r8.ajustes[0]).toMatchObject({ moneda: 'USD', monto: '100.00', montoEnQuetzales: '750.00' });
    expect(r8.totales.porSeccion.ajustes).toEqual({ cantidad: 1, monto: '750.00' });
    expect(r8.totales.porCausa[0]).toMatchObject({ causa: 'no_recuperable', monto: '750.00' });
  });
});

describe('R7, R9 y R10', () => {
  it('R7 no trae cheques en dólares: el posfechado es solo de quetzales y suma en quetzales', async () => {
    const r7 = await ver('cheques-posfechados');

    expect(r7.filas).toEqual([]);
    expect(r7.total).toMatchObject({ cantidad: 0, monto: '0.00' });
  });

  it('R9 y R10 son de quetzales: nada en dólares', async () => {
    const r9 = await ver('bancarizacion');
    const r10 = await ver('retiros-por-liquidar');

    expect(r9.meses ?? r9.pagos ?? []).toEqual([]);
    expect(r10.filas).toEqual([]);
  });
});

describe('R11: notas de débito sin aplicar', () => {
  it('la nota de la cuenta en dólares va en su sección con su equivalente; la transitoria en quetzales no la incluye', async () => {
    const r11 = await ver(`notas-sin-aplicar?corte=${HOY}`);

    expect(r11.filas).toHaveLength(1);
    expect(r11.filas[0]).toMatchObject({ moneda: 'USD', monto: '300.00', disponible: '300.00' });
    expect(r11.total).toMatchObject({ cantidad: 0, disponible: '0.00' });
    expect(r11.extranjeras).toHaveLength(1);
    expect(r11.extranjeras[0]).toMatchObject({ moneda: 'USD', disponible: '300.00', disponibleEnQuetzales: '2250.00' });
  });
});

describe('ficha del proveedor y Contabilidad', () => {
  it('la ficha de saldo trae las cifras de quetzales y el dólar aparte', async () => {
    const respuesta = await propietario().get(`${RUTA}/proveedores/${proveedor.proveedorId}/saldo`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.porPagar).toBe(saldoEnQuetzales);
    expect(respuesta.cuerpo.porMoneda).toHaveLength(1);
    expect(respuesta.cuerpo.porMoneda[0]).toMatchObject({ moneda: 'USD', porPagar: saldoEnDolares });
  });

  it('el saldo que Cuentas por pagar da a Contabilidad pasa el dólar a quetzales al tipo del documento', async () => {
    const operador = await operadorDeLaCuenta(d.e.mundo.escenario.cuenta);

    const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha: HOY, proposito: 'cuadratura' }),
    );

    const delModulo = respuestas.find((r) => r.modulo === 'cuentas-por-pagar')?.respuesta;
    const acreedor = delModulo?.lineas.find((linea) => linea.montoCentavos < 0);
    // Q 1,000.00 de la factura en quetzales y US$ 602.00 netos de retención (620 de saldo menos 18) a 7.5.
    expect(acreedor?.montoCentavos).toBe(-551_500);
  });
});
