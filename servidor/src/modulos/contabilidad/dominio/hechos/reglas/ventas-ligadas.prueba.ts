import { describe, expect, it } from 'vitest';
import type { EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeDocumentoDeVentaRegistrado } from './ventas-del-libro.js';

const linea = { tipo: 'bien', claseFiscal: 'gravada', conceptoDeIngresoId: 'maiz', esComponenteDeCombo: false };

const venta = (totalCentavos: number, cambios: object = {}) => ({
  ventaId: 'v1',
  inscrita: true,
  regimenIva: 'general',
  condicion: 'contado',
  lineas: [{ ...linea, totalCentavos }],
  pagos: [{ destinoDelDinero: 'caja', cobroId: null }],
  ...cambios,
});

const planear = (ivaCentavos: number, ventas: object[], cambios: object = {}) =>
  new ReglaDeDocumentoDeVentaRegistrado().planear({
    id: 'e1',
    nombre: 'libro-de-ventas.documento_registrado',
    version: 1,
    ocurridoEn: new Date('2027-02-05T12:00:00Z'),
    datos: {
      documentoId: 'd1',
      tipo: 'factura',
      fechaEmision: '2027-02-05',
      periodo: '2027-01-01',
      lineas: [{ conceptoDeIngresoId: 'maiz', baseCentavos: 10_000 - ivaCentavos, ivaCentavos }],
      liquidacion: [],
      regulariza: { ventas },
      ...cambios,
    },
  } as EventoParaRegla);

const montos = (plan: PlanDeHecho) =>
  plan.tipo === 'partida' ? plan.partida.lineas.map(({ rol, debe, haber }) => [rol, debe, haber]) : plan.tipo;

describe('la factura que cubre ventas ya anotadas sin factura', () => {
  const dos = [venta(5_000), venta(5_000, { ventaId: 'v2' })];

  it('solo pasa el IVA pendiente a débito fiscal, con el centavo del redondeo a las ventas', () => {
    expect(montos(planear(1_071, dos))).toEqual([
      ['iva_pendiente_de_documentar', 1_072, 0],
      ['iva_debito_fiscal', 0, 1_071],
      ['ingresos_por_ventas', 0, 1],
    ]);
  });

  it('un centavo de más se carga a las ventas', () => {
    expect(montos(planear(1_073, dos))).toContainEqual(['ingresos_por_ventas', 1, 0]);
  });

  it('la glosa dice de qué mes es la entrega', () => {
    const plan = planear(1_072, dos);

    expect(plan.tipo === 'partida' && plan.partida.glosa).toContain('IVA de la entrega de');
  });

  it('sin IVA en ninguna parte no hay partida', () => {
    const exentas = [venta(10_000, { lineas: [{ ...linea, claseFiscal: 'exenta', totalCentavos: 10_000 }] })];

    expect(planear(0, exentas).tipo).toBe('sin_partida');
  });

  it('una diferencia mayor que la tolerancia queda a la vista, sin doble ingreso', () => {
    expect(planear(900, dos).tipo).toBe('sin_regla');
  });

  it('de un combo cuenta el IVA pendiente una sola vez', () => {
    const lineas = [
      { ...linea, tipo: 'combo', totalCentavos: 10_000 },
      { ...linea, totalCentavos: 10_000, esComponenteDeCombo: true },
    ];

    const plan = planear(1_071, [venta(10_000, { lineas })]);

    expect(JSON.stringify(plan)).toContain('IVA pendiente de las ventas: Q10.71');
  });

  it('una venta que no tiene partida propia deja la factura a la vista', () => {
    const conTarjeta = [venta(10_000, { pagos: [{ destinoDelDinero: 'por_liquidar', cobroId: null }] })];

    expect(planear(1_071, conTarjeta).tipo).toBe('sin_regla');
  });
});

describe('la factura que vuelve a ligar las mismas ventas', () => {
  const fechaDe = (plan: PlanDeHecho) => (plan.tipo === 'partida' ? plan.partida.fechaDelHecho : plan.tipo);

  it.each([
    // El ejemplo del contador: F2 es del 20-ene y F1 se anuló el 1-mar, así que 2.1.30 y 2.1.13 no se mueven antes.
    ['anulada la anterior después de su emisión', '2027-03-01', '2027-03-01'],
    ['anulada la anterior antes de su emisión', '2027-01-15', '2027-02-05'],
    ['sin factura anterior', null, '2027-02-05'],
  ])('%s, la partida lleva la mayor de las dos fechas', (_caso, noAntesDe, esperada) => {
    const plan = planear(1_071, [venta(10_000)], { regulariza: { ventas: [venta(10_000)], noAntesDe } });

    expect(fechaDe(plan)).toBe(esperada);
  });

  it('la factura del día no lleva ventas y queda sin partida', () => {
    expect(planear(0, []).tipo).toBe('sin_partida');
  });
});
