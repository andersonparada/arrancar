import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';
import type { SaldoAFavor } from '../../servicios/tipos-de-saldos';
import { edicionInicialDeCobro } from '../cobros/edicion-de-cobro';
import { diferenciasDelCobro, faltantePerdonable } from './diferencia-menor';
import {
  edicionDeDevolucionVacia,
  erroresDeDevolucion,
  erroresPorOrigen,
  operacionDeDevolucion,
  origenesDe,
  resumenDeDevolucion,
  solicitudDeDevolucion,
} from './edicion-de-devolucion';
import { erroresDeCruce, montoDelCruce } from './edicion-de-recibo';
import { hashDeAnulacionDeCobro, hashDeDevolucion, textoDeDevolucion } from './hashes-de-saldos';
import { motivoDeNoAnular, sePuedeAnular } from './reglas-de-saldos';
import { maximoPorPerdonar } from './usar-ajustes-del-documento';
import { montoEscrito } from '../monto-escrito';

// Los textos con fecha leen el formato de la sesión: hace falta la tienda antes de armar los orígenes.
setActivePinia(createPinia());
beforeEach(() => setActivePinia(createPinia()));

const SALDO: SaldoAFavor = {
  clienteId: 'c1',
  total: '80.00',
  recibos: [
    {
      cobroId: 'r1',
      numeroImpreso: '7',
      fecha: '2026-03-01',
      forma: 'directo',
      medio: 'efectivo',
      deControl: false,
      pideSegundaPersona: true,
      efectivoPorDepositar: true,
      libre: '50.00',
    },
  ],
  notas: [{ abonoId: 'n1', documento: 'Nota de crédito 3', fecha: '2026-03-02', libre: '30.00' }],
};
const origenes = origenesDe(SALDO);
const edicion = (cambios = {}) => ({
  ...edicionDeDevolucionVacia('2026-03-10'),
  motivo: 'Sobró',
  recibidoPor: 'Ana',
  medio: 'efectivo' as const,
  ...cambios,
});

describe('devolución de saldo a favor', () => {
  it('pide marcar un saldo, no pasar lo libre y decir el motivo', () => {
    expect(erroresDeDevolucion(edicion(), origenes, false).origenes).toBeDefined();
    const vacios = { montos: { 'r:r1': '51' }, motivo: ' ', recibidoPor: ' ' };
    const errores = erroresDeDevolucion(edicion(vacios), origenes, false);
    expect(Object.keys(errores).sort()).toEqual(['motivo', 'r:r1', 'recibidoPor']);
  });

  it('pide el medio y, según Bancos, la chequera, la cuenta o la referencia', () => {
    const montos = { 'n:n1': '10' };
    const con = (cambios: object, bancos = true) =>
      erroresDeDevolucion(edicion({ montos, ...cambios }), origenes, bancos);
    expect(con({ medio: null }).medio).toBeDefined();
    expect(con({ medio: 'cheque' }).chequeraId).toBeDefined();
    expect(con({ medio: 'nota_de_debito' }).cuentaBancariaId).toBeDefined();
    expect(con({ medio: 'transferencia' }, false).referencia).toBeDefined();
    expect(con({ medio: 'efectivo' }, false)).toEqual({});
  });

  it('manda solo lo que el medio usa: con Bancos el cheque lleva chequera; sin Bancos, referencia', () => {
    const escrita = edicion({
      montos: { 'r:r1': '20', 'n:n1': '' },
      medio: 'cheque',
      chequeraId: 'q',
      referencia: '9',
    });
    expect(solicitudDeDevolucion('c1', escrita, { origenes, bancosActivo: false })).toEqual({
      clienteId: 'c1',
      fecha: '2026-03-10',
      motivo: 'Sobró',
      recibidoPor: 'Ana',
      medio: 'cheque',
      referencia: '9',
      origenes: [{ cobroId: 'r1', monto: '20.00' }],
    });
    const conBancos = solicitudDeDevolucion('c1', escrita, { origenes, bancosActivo: true });
    expect(conBancos).toMatchObject({ medio: 'cheque', chequeraId: 'q', noNegociable: true });
    expect(conBancos.referencia).toBeUndefined();
  });

  it('los errores del servidor vuelven a la fila de su origen', () => {
    const escrita = edicion({ montos: { 'n:n1': '10' } });
    expect(erroresPorOrigen({ 'origenes.0': 'mal' }, escrita, origenes)).toEqual({ 'n:n1': 'mal' });
  });

  it('el resumen avisa de la segunda persona y de lo que pasa en Bancos', () => {
    const solicitud = solicitudDeDevolucion('c1', edicion({ montos: { 'r:r1': '20' } }), {
      origenes,
      bancosActivo: false,
    });
    const texto = resumenDeDevolucion('Ana', solicitud, { pideSegundaPersona: true, bancosActivo: false });
    expect(texto).toContain('otra persona');
    expect(texto).toContain('ningún movimiento');
  });
});

describe('huellas para autorizar (las mismas que calcula el servidor)', () => {
  const operacion = {
    clienteId: 'c1',
    fecha: '2026-03-10',
    medio: 'efectivo',
    origenes: [
      { id: 'b', centavos: 500 },
      { id: 'a', centavos: 2000 },
    ],
  };

  it('une las partes con los orígenes ordenados y el total en centavos', () => {
    expect(textoDeDevolucion(operacion)).toBe('devolver_saldo_directo|c1|2026-03-10|2500|efectivo|a:2000|b:500');
  });

  it('son sha-256 en hexadecimal', async () => {
    expect(await hashDeDevolucion(operacion)).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashDeAnulacionDeCobro('x')).toBe('331731e9d9b4380c32369299c0cb638fb877af699ad080362883fff049e18d8a');
  });

  it('arma la operación desde la solicitud', () => {
    const solicitud = solicitudDeDevolucion('c1', edicion({ montos: { 'r:r1': '20' } }), {
      origenes,
      bancosActivo: false,
    });
    expect(operacionDeDevolucion(solicitud).origenes).toEqual([{ id: 'r1', centavos: 2000 }]);
  });
});

describe('cruce', () => {
  const factura = {
    id: 'f',
    tipo: 'factura',
    serie: null,
    numero: '1',
    fechaEmision: '2026-01-01',
    vencimiento: null,
    total: '40.00',
    saldo: '40.00',
    deControl: true,
    vencido: false,
  };
  const recibo = SALDO.recibos[0]!;

  it('propone lo menor entre lo libre y lo que se debe, y exige factura y motivo', () => {
    expect(montoDelCruce(recibo, factura)).toBe('40.00');
    const errores = erroresDeCruce({ cargoId: 'f', monto: '41', motivo: '' }, recibo, [factura]);
    expect(Object.keys(errores).sort()).toEqual(['monto', 'motivo']);
    expect(erroresDeCruce({ cargoId: null, monto: '', motivo: 'x' }, recibo, [factura]).cargoId).toBeDefined();
  });

  it('acepta un monto parcial escrito en el campo numérico, que entrega un número', () => {
    const edicion = { cargoId: 'f', monto: montoEscrito(12.5), motivo: 'Cambio' };
    expect(erroresDeCruce(edicion, recibo, [factura])).toEqual({});
    expect(edicion.monto.trim()).toBe('12.5');
  });
});

describe('anular un cobro', () => {
  const cobro = { estado: 'vigente', forma: 'deposito', depositoDeEfectivoId: null, devuelto: '0.00' } as const;

  it('dice qué hay que deshacer antes', () => {
    expect(sePuedeAnular(cobro)).toBe(true);
    expect(motivoDeNoAnular({ ...cobro, forma: 'caja' })).toContain('se anula desde su recibo');
    expect(motivoDeNoAnular({ ...cobro, depositoDeEfectivoId: 'd' })).toContain('depósito');
    expect(motivoDeNoAnular({ ...cobro, devuelto: '1.00' })).toContain('devolución');
    expect(sePuedeAnular({ ...cobro, estado: 'anulado' })).toBe(false);
  });
});

describe('diferencia menor', () => {
  const cargo: CargoParaCobrar = {
    id: 'f',
    documentoId: 'd',
    origen: 'libro_de_ventas',
    tipo: 'factura',
    serie: null,
    numero: '1',
    fechaEmision: '2026-01-01',
    vencimiento: null,
    total: '100.00',
    saldo: '100.00',
    vencido: false,
  };
  const cobrando = (monto: string, cambios = {}) => ({
    ...edicionInicialDeCobro('c1'),
    aplicado: { f: monto },
    perdonadas: ['f'],
    ...cambios,
  });

  const con = (edicionDeCobro: ReturnType<typeof cobrando>, topeCentavos = 100) => ({
    edicion: edicionDeCobro,
    disponibles: [],
    topeCentavos,
  });

  it('solo perdona lo que falta si cabe en el tope', () => {
    expect(faltantePerdonable(con(cobrando('99.50')), cargo)).toBe(50);
    expect(faltantePerdonable(con(cobrando('98.00')), cargo)).toBe(0);
    expect(faltantePerdonable(con(cobrando('')), cargo)).toBe(0);
    expect(diferenciasDelCobro(con(cobrando('99.50')), [cargo])).toEqual([{ cargoId: 'f', monto: '0.50' }]);
  });

  it('descuenta las retenciones informadas en la factura', () => {
    const retencionesNuevas = [{ cargoId: 'f', regla: null, base: '', monto: '4.50', motivo: '' }];
    expect(faltantePerdonable(con(cobrando('95.00', { retencionesNuevas })), cargo)).toBe(50);
  });

  it('no perdona nada con solo retenciones ni con tope cero', () => {
    expect(diferenciasDelCobro(con(cobrando('99.50', { forma: 'solo_retenciones' })), [cargo])).toEqual([]);
    expect(diferenciasDelCobro(con(cobrando('99.50'), 0), [cargo])).toEqual([]);
  });

  it('en el documento, el máximo resta lo ya perdonado', () => {
    const ajuste = { monto: '0.60', estado: 'vigente' } as never;
    expect(maximoPorPerdonar('5.00', [ajuste], 100)).toBe(40);
    expect(maximoPorPerdonar('0.20', [], 100)).toBe(20);
    // Con el tope de la empresa en cero no se ofrece «Perdonar».
    expect(maximoPorPerdonar('0.20', [], 0)).toBe(0);
  });
});
