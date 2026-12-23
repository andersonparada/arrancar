import { describe, expect, it } from 'vitest';
import { armarAntiguedad, titulosDeTramos, tramoDe } from './antiguedad.js';
import { filtrarPorClase } from './cartera-al-corte.js';
import { podriaEstarPrescrita } from './prescripcion.js';
import { cargo, recibo } from './reportes-de-cartera.soporte.js';
import { armarSaldosAFavor } from './saldos-a-favor.js';
import { armarPorVencer, armarSaldosPorCliente } from './saldos.js';

const opciones = { corte: '2026-03-31', tramos: [60, 30], por: 'vencimiento' as const, aniosDeAviso: 2 };

describe('antigüedad de saldos', () => {
  it('nombra los tramos según se cuente desde el vencimiento o la emisión', () => {
    expect(titulosDeTramos([60, 30], 'vencimiento')).toEqual([
      'Sin vencer',
      '1 a 30 días',
      '31 a 60 días',
      'Más de 60 días',
    ]);
    expect(titulosDeTramos([30], 'emision')).toEqual(['0 a 30 días de emitido', 'Más de 30 días de emitido']);
  });

  it('pone cada cargo en su tramo; el día del vencimiento todavía no está vencido', () => {
    const en = (vencimiento: string) => tramoDe(cargo({ vencimiento }), opciones);
    const tramos = [en('2026-03-31'), en('2026-03-30'), en('2026-03-01'), en('2026-02-28'), en('2025-12-01')];
    expect(tramos).toEqual([0, 1, 1, 2, 3]);
    expect(tramoDe(cargo({ fechaEmision: '2026-03-31' }), { ...opciones, por: 'emision' })).toBe(0);
  });

  it('separa por clase y deja lo que hay a favor aparte, sin compensarlo', () => {
    const documentos = [cargo(), cargo({ clase: 'control', saldoCentavos: 500 })];
    const reporte = armarAntiguedad({ documentos, recibos: [recibo()] }, opciones);
    expect(reporte.filas.map((f) => [f.clase, f.totalCentavos, f.aFavorCentavos])).toEqual([
      ['control', 500, 0],
      ['formal', 10000, 2500],
    ]);
    expect(reporte.totales).toMatchObject({ totalCentavos: 10500, aFavorCentavos: 2500 });
  });
});

describe('aviso de prescripción', () => {
  const base = { fechaEmision: '2024-01-01', vencimiento: '2024-03-31', ultimoAbono: null, anios: 2 };

  it('avisa a los dos años del vencimiento y un abono posterior lo reinicia', () => {
    expect(podriaEstarPrescrita({ ...base, corte: '2026-03-30' })).toBe(false);
    expect(podriaEstarPrescrita({ ...base, corte: '2026-03-31' })).toBe(true);
    expect(podriaEstarPrescrita({ ...base, ultimoAbono: '2025-01-01', corte: '2026-03-31' })).toBe(false);
  });
});

describe('filtro de clase y saldos', () => {
  const cartera = {
    documentos: [cargo(), cargo({ clase: 'control', saldoCentavos: 500, esSaldoInicial: true })],
    recibos: [recibo({ saldoCentavos: 20000 }), recibo({ clase: 'control', esAnticipo: true })],
  };

  it('dice cuánto quedó fuera', () => {
    expect(filtrarPorClase(cartera, 'formal').excluido).toEqual({ porCobrarCentavos: 500, aFavorCentavos: 2500 });
    expect(filtrarPorClase(cartera, 'todas').excluido).toBeNull();
  });

  it('separa deudores de acreedores y señala los saldos iniciales', () => {
    const { filas, totales } = armarSaldosPorCliente(cartera, '2026-03-31');
    expect(filas.map((f) => [f.clase, f.posicion])).toEqual([
      ['control', 'acreedor'],
      ['formal', 'acreedor'],
    ]);
    expect(totales).toMatchObject({
      porCobrarCentavos: 10500,
      aFavorCentavos: 22500,
      vencidoCentavos: 10500,
      acreedoresCentavos: 12000,
      deudoresCentavos: 0,
      deSaldosInicialesCentavos: 500,
    });
  });

  it('el saldo a favor va por clase de recibo, con su origen y sus días', () => {
    const { filas, totales } = armarSaldosAFavor(cartera, '2026-03-31');
    expect(filas.map((f) => [f.origen, f.dias])).toEqual([
      ['pago_de_mas', 30],
      ['anticipo', 30],
    ]);
    expect(totales).toEqual({ formalCentavos: 20000, controlCentavos: 2500, totalCentavos: 22500 });
  });

  it('por vencer: solo lo que vence entre el corte y los próximos días', () => {
    const documentos = [cargo({ vencimiento: '2026-04-10' }), cargo({ vencimiento: '2026-03-30' }), cargo()];
    const reporte = armarPorVencer({ documentos, recibos: [] }, { corte: '2026-03-31', dias: 15 });
    expect(reporte.documentos.map((d) => d.diasParaVencer)).toEqual([10]);
    expect(reporte.hasta).toBe('2026-04-15');
  });
});

describe('saldos negativos a una fecha de corte', () => {
  const anulados = [{ numero: '12', fechaDeBaja: '2026-04-03' }];
  const cartera = {
    documentos: [cargo({ saldoCentavos: -10000, esSaldoInicial: true, cobrosDadosDeBajaDespues: anulados })],
    recibos: [recibo({ saldoCentavos: -100 })],
  };
  const corte = '2026-03-31';

  it('el documento cobrado de más va a favor y no resta en lo por cobrar, los tramos ni lo vencido', () => {
    const conDeuda = { ...cartera, documentos: [...cartera.documentos, cargo()] };
    const saldos = armarSaldosPorCliente(conDeuda, corte);
    expect(saldos.totales).toMatchObject({
      porCobrarCentavos: 10000,
      vencidoCentavos: 10000,
      aFavorCentavos: 9900,
      deSaldosInicialesCentavos: 0,
    });
    const antiguedad = armarAntiguedad(conDeuda, opciones);
    expect(antiguedad.totales).toMatchObject({ totalCentavos: 10000, aFavorCentavos: 9900 });
    expect(antiguedad.cobradoDeMas).toEqual({ documentos: 1, montoCentavos: 10000 });
    expect(armarPorVencer(cartera, { corte: '2026-01-01', dias: 60 }).documentos).toEqual([]);
  });

  it('en saldos a favor lleva su origen, lo negativo de un recibo se marca y el detalle nombra lo anulado', () => {
    const reporte = armarSaldosAFavor(cartera, corte);
    expect(reporte.filas.map((f) => [f.origen, f.montoCentavos, f.porRevisar])).toEqual([
      ['cobrado_de_mas', 10000, false],
      ['pago_de_mas', -100, true],
    ]);
    expect(reporte.totales.totalCentavos).toBe(9900);
    expect(reporte.detalleDeMas).toEqual([expect.objectContaining({ documento: 'A-1', cobrosAnulados: anulados })]);
  });
});
