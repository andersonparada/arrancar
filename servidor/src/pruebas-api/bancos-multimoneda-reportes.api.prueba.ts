/**
 * MM-B3: los reportes de Bancos con cuentas en dólares: nunca mezclan monedas (diseño de Multimoneda §7.2 y §17).
 * Cuentas: una en dólares con USD 1,000.00 y un cheque de USD 200.00 hace 40 días (tipo 7.0), y otra en quetzales con
 * Q1,000.00 hoy; el dólar de hoy vale 7.5.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Prueba de reportes de Bancos en dólares';
const haceDias = (dias: number) =>
  new Date(Date.parse(`${HOY}T12:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);
const ANTIGUO = haceDias(40);
const ANTES_DEL_RANGO = haceDias(31);

let e: BancosEnDolares;
let dolares = { id: '' };
let quetzales = { id: '' };

async function cargarTipo(fecha: string, referencia: string) {
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', { moneda: 'USD', fecha, referencia, motivo: MOTIVO });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
}

async function emitirCheque(cuentaId: string) {
  const siguiente = await e.propietario.get(`/api/bancos/cuentas-bancarias/${cuentaId}/siguiente-cheque`);
  const emitido = await e.propietario.post(`/api/bancos/cheques/${siguiente.cuerpo.id}/emitir`, {
    fecha: ANTIGUO,
    monto: '200.00',
    beneficiario: 'Proveedor S.A.',
    noNegociable: true,
    conceptoId: e.conceptoId,
    referencia: null,
    observaciones: null,
  });
  expect(emitido.estado, JSON.stringify(emitido.cuerpo)).toBe(200);
}

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmmr');
  await cargarTipo(ANTIGUO, '7.0');
  await cargarTipo(ANTES_DEL_RANGO, '7.0');
  dolares = await e.cuentaEn('USD');
  quetzales = await e.cuentaEn('GTQ');
  expect((await e.nota(dolares.id, { fecha: ANTIGUO })).estado).toBe(201);
  await emitirCheque(dolares.id);
  expect((await e.nota(quetzales.id)).estado).toBe(201);
});

afterAll(async () => {
  await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
  await e?.limpiar();
});

describe('saldos por cuenta', () => {
  it('cada cuenta en su moneda y los totales por moneda, sin sumar quetzales con dólares', async () => {
    const respuesta = await e.propietario.get(`/api/bancos/saldos-por-cuenta?fecha=${HOY}`);

    expect(respuesta.estado).toBe(200);
    const { cuentas, porMoneda, bancos } = respuesta.cuerpo;
    expect(cuentas.find((c: { cuentaBancariaId: string }) => c.cuentaBancariaId === dolares.id)).toMatchObject({
      moneda: 'USD',
      saldoEnLibros: '800.00',
    });
    expect(porMoneda.map((total: { moneda: string }) => total.moneda)).toEqual(['GTQ', 'USD']);
    expect(porMoneda[1].bancos).toMatchObject({ cantidadDeCuentas: 1, saldoEnLibros: '800.00' });
    expect(bancos).toMatchObject({ cantidadDeCuentas: 1, saldoEnLibros: '1000.00' });
  });

  it('el Excel lleva la moneda de cada cuenta y un total de bancos por moneda', async () => {
    const respuesta = await e.propietario.get(`/api/bancos/saldos-por-cuenta/exportar?fecha=${HOY}`);

    const filas = await filasDeExcel(respuesta.cuerpo as Buffer);

    expect(filas[0]).toContain('Moneda');
    expect(filas.some((fila) => fila[0] === 'Total Bancos (USD)' && fila[3] === 'USD')).toBe(true);
    expect(filas.some((fila) => fila[0] === 'Total Bancos')).toBe(true);
  });
});

describe('flujo de efectivo', () => {
  it('va en quetzales, lleva el efecto del tipo de cambio y cuadra', async () => {
    const respuesta = await e.propietario.get(`/api/bancos/flujo-de-efectivo?desde=${haceDias(30)}&hasta=${HOY}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    // Al inicio, USD 800 costaron Q5,600 y valen 800 × 7.0 = Q5,600; al final valen 800 × 7.5 = Q6,000: efecto Q400.
    expect(respuesta.cuerpo).toMatchObject({ moneda: 'GTQ', efectoDelTipoDeCambio: '400.00' });
    expect(respuesta.cuerpo.control).toMatchObject({
      saldoAlInicio: '5600.00',
      flujoNeto: '1000.00',
      efectoDelTipoDeCambio: '400.00',
      saldoAlFinal: '7000.00',
      saldoCalculado: '7000.00',
      diferencia: '0.00',
      cuadra: true,
    });
  });

  it('un flujo que incluye las notas en dólares suma sus equivalentes, no sus montos', async () => {
    const respuesta = await e.propietario.get(`/api/bancos/flujo-de-efectivo?desde=${ANTIGUO}&hasta=${HOY}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.control).toMatchObject({ flujoNeto: '6600.00', efectoDelTipoDeCambio: '400.00' });
    expect(respuesta.cuerpo.control.cuadra).toBe(true);
  });
});

describe('movimientos por concepto', () => {
  it('suma los equivalentes en quetzales: 7,000 + 1,000 de entradas y 1,400 de salidas', async () => {
    const respuesta = await e.propietario.get(`/api/bancos/movimientos-por-concepto?desde=${ANTIGUO}&hasta=${HOY}`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ moneda: 'GTQ', entradas: '8000.00', salidas: '1400.00', neto: '6600.00' });
  });
});

describe('cheques caducos', () => {
  it('el cheque en dólares sale con su moneda y su equivalente, y el total va en quetzales', async () => {
    const respuesta = await e.propietario.get('/api/bancos/cheques-caducos?meses=1');

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.cheques[0]).toMatchObject({ moneda: 'USD', monto: '200.00', montoEnQuetzales: '1400.00' });
    expect(respuesta.cuerpo).toMatchObject({
      montoTotal: '1400.00',
      porMoneda: [{ moneda: 'USD', cantidad: 1, monto: '200.00' }],
    });
  });
});

describe('intereses y retenciones', () => {
  it('una nota de intereses en dólares trae su ISR en quetzales al tipo de la nota (V-11)', async () => {
    const concepto = await e.propietario.post('/api/bancos/conceptos', {
      nombre: 'Intereses ganados en dólares',
      aplicaA: 'credito',
      actividadDeFlujo: 'operacion',
      grupoDeFlujo: null,
      esCargoBancario: false,
      pideDatosDeIntereses: true,
      admiteFactura: false,
      activo: true,
    });
    expect(concepto.estado).toBe(201);
    const nota = await e.nota(dolares.id, {
      monto: '90.00',
      conceptoId: concepto.cuerpo.id,
      interesBruto: '100.00',
      isrRetenido: '10.00',
    });
    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);

    const respuesta = await e.propietario.get(`/api/bancos/intereses-y-retenciones?desde=${HOY}&hasta=${HOY}`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.intereses[0]).toMatchObject({
      moneda: 'USD',
      interesBruto: '100.00',
      isrRetenido: '10.00',
      netoEnQuetzales: '675.00',
      isrRetenidoEnQuetzales: '75.00',
      interesBrutoEnQuetzales: '750.00',
    });
    expect(respuesta.cuerpo).toMatchObject({ interesBruto: '750.00', isrRetenido: '75.00', neto: '675.00' });
    expect(respuesta.cuerpo.porMoneda).toEqual([
      { moneda: 'USD', cantidad: 1, interesBruto: '100.00', isrRetenido: '10.00', neto: '90.00' },
    ]);
  });
});

describe('ISR de la constancia en dólares (U-8)', () => {
  const nuevoConcepto = async (nombre: string) =>
    (
      await e.propietario.post('/api/bancos/conceptos', {
        nombre,
        aplicaA: 'credito',
        actividadDeFlujo: 'operacion',
        grupoDeFlujo: null,
        esCargoBancario: false,
        pideDatosDeIntereses: true,
        admiteFactura: false,
        activo: true,
      })
    ).cuerpo.id as string;

  it('el bruto en quetzales usa el ISR de la constancia y el reporte muestra la diferencia con el cálculo', async () => {
    const conceptoId = await nuevoConcepto('Intereses con constancia');
    const nota = await e.nota(dolares.id, {
      monto: '90.00',
      conceptoId,
      interesBruto: '100.00',
      isrRetenido: '10.00',
      isrConstanciaEnQuetzales: '76.00',
    });
    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);

    const respuesta = await e.propietario.get(`/api/bancos/intereses-y-retenciones?desde=${HOY}&hasta=${HOY}`);

    const constancia = respuesta.cuerpo.intereses.find(
      (fila: { isrConstanciaEnQuetzales: string | null }) => fila.isrConstanciaEnQuetzales === '76.00',
    );
    expect(constancia).toMatchObject({
      isrRetenidoEnQuetzales: '76.00',
      isrCalculadoEnQuetzales: '75.00',
      diferenciaDelIsrEnQuetzales: '1.00',
      interesBrutoEnQuetzales: '751.00',
    });
  });

  it('en una cuenta en quetzales se rechaza', async () => {
    const conceptoId = await nuevoConcepto('Intereses en quetzales con constancia');
    const quetzales = await e.cuentaEn('GTQ');

    const nota = await e.nota(quetzales.id, {
      monto: '90.00',
      conceptoId,
      interesBruto: '100.00',
      isrRetenido: '10.00',
      isrConstanciaEnQuetzales: '10.00',
    });

    expect(nota.estado).toBe(400);
    expect(nota.cuerpo.error.codigo).toBe('isr_de_constancia_no_aplica');
  });
});

describe('Excel de cuentas bancarias', () => {
  it('exporta la moneda de cada cuenta', async () => {
    const respuesta = await e.propietario.get('/api/bancos/cuentas-bancarias/exportar');
    expect(respuesta.estado).toBe(200);

    const filas = await filasDeExcel(respuesta.cuerpo as Buffer);

    const columna = filas[0]!.findIndex((titulo) => String(titulo).startsWith('Moneda'));
    expect(columna).toBeGreaterThan(-1);
    expect(filas.slice(1).map((fila) => fila[columna])).toEqual(expect.arrayContaining(['USD', 'GTQ']));
  });
});
