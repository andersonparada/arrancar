import { describe, expect, it } from 'vitest';
import {
  calcularInteres,
  calcularInteresDePartes,
  interesDeUnTramo,
  type CargoEnMora,
  type Reduccion,
} from './calculo-de-interes.js';
import { sumarDias, sumarMeses } from './fechas.js';
import { repartirReducciones, type ReduccionDelCargo } from './partes-del-cargo.js';

const VENCE = '2026-11-30';

const cargo = (capital: number, cambios: Partial<CargoEnMora> = {}): CargoEnMora => ({
  capitalCentavos: capital,
  vencimiento: VENCE,
  diasDeGracia: 0,
  tasaAnual: 18,
  reducciones: [],
  ...cambios,
});

const abono = (dias: number, centavos: number, vencimiento = VENCE): Reduccion => ({
  fecha: sumarDias(vencimiento, dias),
  centavos,
});

const alDia = (datos: CargoEnMora, dias: number) => calcularInteres(datos, sumarDias(datos.vencimiento, dias));

/** Los ejemplos del dictamen del contador (28-12-2026), §5. */
describe('interés por mora', () => {
  it('1: Q10,000 a 30 días', () => {
    const resultado = calcularInteres(cargo(1_000_000), '2026-12-30');
    expect(resultado).toMatchObject({ interesCentavos: 14_795, dias: 30, desde: '2026-12-01', topado: false });
  });

  it('2a y 2b: el abono a capital baja la base desde su fecha', () => {
    const datos = cargo(1_120_000, { vencimiento: '2026-10-31' });
    expect(calcularInteres(datos, '2026-11-15').interesCentavos).toBe(8_285);
    const conAbono = { ...datos, reducciones: [{ fecha: '2026-11-15', centavos: 491_715 }] };
    const resultado = calcularInteres(conAbono, '2026-12-15');
    expect(resultado.tramos.map((t) => t.interesCentavos)).toEqual([8_285, 9_295]);
    expect(resultado.capitalPendienteCentavos).toBe(628_285);
  });

  it('2c: con capital primero, lo anterior queda pendiente y sigue sobre lo que falta', () => {
    const datos = cargo(1_120_000, {
      vencimiento: '2026-10-31',
      reducciones: [{ fecha: '2026-11-15', centavos: 500_000 }],
    });
    expect(calcularInteres(datos, '2026-12-15').interesCentavos).toBe(8_285 + 9_173);
  });

  it('3: 60 días son Q295.89 y no capitaliza', () => {
    expect(alDia(cargo(1_000_000), 60).interesCentavos).toBe(29_589);
  });

  it('4: pagar interés no baja el capital ni cambia lo que corre', () => {
    expect(alDia(cargo(1_000_000), 90).interesCentavos - 20_000).toBe(9_589 + 14_795);
  });

  it('5: lo retenido con constancia nunca fue saldo pendiente', () => {
    const datos = cargo(1_120_000, { reducciones: [{ fecha: null, centavos: 18_000 }] });
    expect(alDia(datos, 30).interesCentavos).toBe(16_304);
  });

  it('6: los días de gracia no se cobran', () => {
    const datos = cargo(1_000_000, { diasDeGracia: 5 });
    expect(alDia(datos, 5)).toMatchObject({ interesCentavos: 0, desde: null });
    expect(alDia(datos, 30)).toMatchObject({ interesCentavos: 12_329, dias: 25 });
  });

  it('7: con 11.05 % son Q90.82', () => {
    expect(alDia(cargo(1_000_000, { tasaAnual: 11.05 }), 30).interesCentavos).toBe(9_082);
  });

  it('antes de vencer y el día del vencimiento no hay interés', () => {
    expect(alDia(cargo(1_000_000), 0).interesCentavos).toBe(0);
    expect(alDia(cargo(1_000_000), -3).interesCentavos).toBe(0);
  });

  it('un abono antes de la mora o durante la gracia baja la base de entrada', () => {
    const datos = cargo(1_000_000, { diasDeGracia: 5, reducciones: [abono(3, 400_000)] });
    expect(alDia(datos, 30).interesCentavos).toBe(interesDeUnTramo(600_000, 18, 25));
  });

  it('el interés no pasa del capital que lo generó', () => {
    const resultado = alDia(cargo(10_000, { tasaAnual: 26 }), 3650);
    expect(resultado).toMatchObject({ interesCentavos: 10_000, topado: true });
  });

  it('pagado todo, deja de correr', () => {
    const datos = cargo(1_000_000, { reducciones: [abono(10, 1_000_000)] });
    expect(alDia(datos, 90)).toMatchObject({ interesCentavos: 4_932, dias: 10, capitalPendienteCentavos: 0 });
  });

  it('sumar meses no se pasa al mes siguiente', () => {
    expect(sumarMeses('2026-12-31', 2)).toBe('2027-02-28');
    expect(sumarMeses('2026-10-01', 2)).toBe('2026-12-01');
  });
});

describe('una factura que regulariza varios comprobantes', () => {
  const parte = (origenId: string, capital: number, vencimiento: string) => ({
    ...{ origenId, vencimiento, emision: vencimiento },
    capitalCentavos: capital,
  });
  const repartir = (total: number, reducciones: ReduccionDelCargo[]) =>
    repartirReducciones({
      cargoId: 'f',
      totalCentavos: total,
      partes: [parte('b', 900_000, '2027-03-31'), parte('a', 100_000, '2027-01-31')],
      reducciones,
    });

  it('cada comprobante corre desde su vencimiento, no todo desde el más antiguo', () => {
    const partes = repartir(1_000_000, []).partes.map((p) => ({ ...p, diasDeGracia: 0, tasaAnual: 18 }));
    const calculo = calcularInteresDePartes(partes, '2027-04-30');
    expect(calculo).toMatchObject({ interesCentavos: 4_389 + 13_315, dias: 89, desde: '2027-02-01' });
  });

  it('lo trasladado baja su comprobante y lo pagado a la factura, primero el interés y luego el más antiguo', () => {
    const { partes, interesSinPagarCentavos } = repartir(1_005_000, [
      { origenId: 'b', fecha: '2027-03-01', centavos: 20_000 },
      { origenId: 'interes', fecha: '2027-03-02', centavos: 1_000 },
      { origenId: null, fecha: '2027-04-01', centavos: 110_000 },
    ]);
    expect(interesSinPagarCentavos).toBe(0);
    expect(partes.map((p) => p.reducciones.map((r) => r.centavos))).toEqual([[100_000], [20_000, 6_000]]);
  });

  it('una nota de crédito rebaja la venta y no el interés', () => {
    const resultado = repartir(1_005_000, [{ origenId: null, fecha: null, centavos: 3_000 }]);
    expect(resultado.interesSinPagarCentavos).toBe(5_000);
  });
});
