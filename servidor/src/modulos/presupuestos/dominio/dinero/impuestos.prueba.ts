/** Impuestos por régimen con los ejemplos del contador (A6-1 a A6-7), rehechos a mano. */
import { describe, expect, it } from 'vitest';
import {
  aporte,
  compra,
  datosDeDinero,
  impuestosDe,
  pago,
  renglonDe,
  rubroDeDinero,
  saldoDe,
  venta,
} from '../../pruebas/dinero.js';
import { armarDineroPorMes } from './armar-dinero.js';
import type { DatosDelDinero, ImpuestosDeLaEmpresa } from './entrada.js';
import { actividadEnCero, calcularImpuestos } from './impuestos.js';

const MARZO = '2027-03';

/** Marzo ya cerrado: se cobró la venta de 22,400 y se pagaron la factura de 11,200 y el recibo de 2,800. */
function marzo(impuestos: ImpuestosDeLaEmpresa, ivaDeVentas: number): DatosDelDinero {
  return datosDeDinero({
    hoy: '2027-03-31',
    meses: 2,
    impuestos,
    creditoPorMes: new Map([[`${MARZO}-01`, 120_000]]),
    aportes: [saldoDe(18400), aporte({ hechos: [venta(MARZO, 22400 - ivaDeVentas, ivaDeVentas)] })],
  });
}

const abril = (datos: DatosDelDinero) => armarDineroPorMes(datos).meses[1]!;

describe('A6-1: el impuesto del mes se paga el siguiente', () => {
  it.each([
    { caso: 'general', impuestos: impuestosDe('general', null, 300), iva: 2400, sale: '900.00', termina: '17500.00' },
    { caso: 'pequeño', impuestos: impuestosDe('pequeno_contribuyente'), iva: 0, sale: '1120.00', termina: '17280.00' },
    { caso: 'primario', impuestos: impuestosDe('primario_pecuario'), iva: 0, sale: '336.00', termina: '18064.00' },
  ])('$caso', ({ impuestos, iva, sale, termina }) => {
    expect(abril(marzo(impuestos, iva))).toMatchObject({ empieza: '18400.00', sale, termina });
  });
});

describe('arrastre y retenciones', () => {
  const tasas = impuestosDe('general').tasas;

  it('A6-2: el crédito que sobra pasa al otro mes y nunca entra como dinero', () => {
    const actividad = (debito: number, credito: number) => ({
      ...actividadEnCero(),
      ivaDebito: debito,
      ivaCredito: credito,
    });
    const { impuestos } = calcularImpuestos({
      regimen: { iva: 'general', isr: null },
      tasas,
      remanenteCentavos: 0,
      meses: [
        { mes: '2027-03-01', actividad: actividad(60_000, 100_000) },
        { mes: '2027-04-01', actividad: actividad(100_000, 0) },
      ],
    });

    expect(impuestos.map(({ centavos }) => centavos)).toEqual([0, 60_000]);
  });

  const retenciones = (conIsr: boolean) => [
    {
      mes: `${MARZO}-01`,
      impuesto: 'iva' as const,
      centavos: 78_000,
      documentoDeVentaId: 'f1',
      pendienteDeCobro: true,
    },
    ...(conIsr
      ? [
          {
            mes: `${MARZO}-01`,
            impuesto: 'isr' as const,
            centavos: 50_000,
            documentoDeVentaId: 'f1',
            pendienteDeCobro: true,
          },
        ]
      : []),
  ];

  it.each([
    { caso: 'ISR opcional', isr: 'opcional_simplificado', entra: '9920.00', termina: '9500.00' },
    { caso: 'ISR sobre utilidades', isr: 'utilidades', entra: '10420.00', termina: '10000.00' },
  ])('A6-3: nos retienen, con $caso', ({ isr, entra, termina }) => {
    const datos = datosDeDinero({
      hoy: '2027-03-01',
      meses: 2,
      impuestos: impuestosDe('general', isr),
      aportes: [
        aporte({ pagos: [{ ...pago('entra', '2027-03-20', 11200), documentoDeVentaId: 'f1' }] }),
        aporte({
          hechos: [venta(MARZO, 10000, 1200)],
          retencionesQueNosHacen: retenciones(isr === 'opcional_simplificado'),
        }),
      ],
    });
    const [primero, segundo] = armarDineroPorMes(datos).meses;

    expect(primero!.entra).toBe(entra);
    expect(segundo!.impuestos.map(({ clase, monto }) => [clase, monto])).toEqual([['iva', '420.00']]);
    expect(segundo!.termina).toBe(termina);
  });

  it('A6-4: ISR opcional sobre 40,000: 1,500 más 700', () => {
    const datos = datosDeDinero({
      hoy: '2027-03-31',
      meses: 2,
      impuestos: impuestosDe('no_afiliado', 'opcional_simplificado'),
      aportes: [aporte({ hechos: [venta(MARZO, 40000)] })],
    });

    expect(abril(datos).impuestos).toMatchObject([{ clase: 'isr', monto: '2200.00' }]);
  });
});

describe('lo previsto', () => {
  const ABONO = rubroDeDinero('abono', { mide: 'compra', pagaIva: true });

  it('A6-7: el recibo consume la base prevista y al resto se le suma el IVA', () => {
    const datos = datosDeDinero({
      meses: 1,
      impuestos: impuestosDe('general'),
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-05', 5000)],
      compras: [compra('2027-05', 2800, 'abono')],
    });

    expect(armarDineroPorMes(datos).meses[0]!.sale).toBe('2464.00');
  });

  it('el IVA de lo previsto entra al cálculo: ventas menos compras', () => {
    const ventas = rubroDeDinero('ventas', { mide: 'ingreso', pagaIva: true });
    const datos = datosDeDinero({
      meses: 2,
      impuestos: impuestosDe('general'),
      rubros: [ABONO, ventas],
      renglones: [renglonDe('ventas', '2027-05', 20000), renglonDe('abono', '2027-05', 12000)],
    });
    const [mayo, junio] = armarDineroPorMes(datos).meses;

    expect(mayo).toMatchObject({ entra: '22400.00', sale: '13440.00' });
    expect(junio!.impuestos).toMatchObject([{ clase: 'iva', monto: '960.00', ajustado: false }]);
  });

  it('A6-5: la provisión no mueve dinero y el aguinaldo sale una sola vez', () => {
    const provision = rubroDeDinero('provision', { mueveDinero: false });
    const aguinaldo = rubroDeDinero('aguinaldo', { mide: 'solo_dinero', sentido: 'sale', conceptoIds: [] });
    const datos = datosDeDinero({
      hoy: '2027-11-01',
      meses: 2,
      rubros: [provision, aguinaldo],
      renglones: [
        renglonDe('provision', '2027-11', 500),
        renglonDe('provision', '2027-12', 500),
        renglonDe('aguinaldo', '2027-12', 6000),
      ],
    });

    expect(armarDineroPorMes(datos).meses.map((m) => m.sale)).toEqual(['0.00', '6000.00']);
  });

  it('A6-6: el neto sale en el mes de la planilla y el IGSS el siguiente; lo previsto queda consumido', () => {
    const jornales = rubroDeDinero('jornales', { esDePlanilla: true, pagaIva: true, conceptoIds: [] });
    const devengado = { ...venta('2027-08', 6000), clase: 'planilla' as const };
    const datos = datosDeDinero({
      hoy: '2027-08-25',
      meses: 2,
      impuestos: impuestosDe('general'),
      rubros: [jornales],
      renglones: [renglonDe('jornales', '2027-08', 6000)],
      aportes: [
        aporte({
          hechos: [devengado],
          pagos: [pago('sale', '2027-08-31', 5710.2), pago('sale', '2027-09-20', 1050)],
        }),
      ],
    });

    expect(armarDineroPorMes(datos).meses.map((m) => m.sale)).toEqual(['5710.20', '1050.00']);
  });
});

describe('lo que se dice y lo que se cambia', () => {
  const datos = (extra: Partial<DatosDelDinero>) =>
    datosDeDinero({
      meses: 2,
      impuestos: impuestosDe('general'),
      aportes: [aporte({ hechos: [venta('2027-05', 10000, 1200)] })],
      ...extra,
    });

  it('lo cambiado a mano manda y conserva el calculado para volver', () => {
    const ajustes = [{ mes: '2027-06-01', clase: 'iva' as const, centavos: 100_000, motivo: 'Lo dijo el contador' }];

    expect(armarDineroPorMes(datos({ ajustes })).meses[1]!.impuestos).toEqual([
      { clase: 'iva', monto: '1000.00', calculado: '1200.00', ajustado: true, motivo: 'Lo dijo el contador' },
    ]);
  });

  it.each([
    { impuestos: impuestosDe('contribuyente_agropecuario'), aviso: 'sin_regla' },
    { impuestos: { ...impuestosDe('general'), regimen: null }, aviso: 'sin_regimen' },
    { impuestos: null, aviso: 'impuestos_a_mano' },
    { impuestos: impuestosDe('general', 'utilidades'), aviso: 'isr_sobre_utilidades' },
  ])('avisa $aviso', ({ impuestos, aviso }) => {
    expect(armarDineroPorMes(datos({ impuestos })).avisos).toContain(aviso);
  });

  it('apagado el cálculo no sale impuesto', () => {
    const parametros = { restoQueSeIgnora: 10_000, calcularImpuestos: false };

    expect(armarDineroPorMes(datos({ parametros })).meses[1]!.impuestos).toEqual([]);
  });

  it('un IVA anotado a mano junto al calculado avisa que se contaría dos veces', () => {
    const rubros = [rubroDeDinero('Pago de IVA', { mide: 'solo_dinero', sentido: 'sale' })];
    const renglones = [renglonDe('Pago de IVA', '2027-06', 500)];

    expect(armarDineroPorMes(datos({ rubros, renglones })).avisos).toContain('impuesto_anotado_a_mano');
  });

  it('el mes ya declarado no se vuelve a calcular', () => {
    const impuestos = { ...impuestosDe('general'), primerMesSinDeclarar: '2027-05-01' };
    const declarado = { ...impuestosDe('general'), primerMesSinDeclarar: '2027-06-01' };

    expect(armarDineroPorMes(datos({ impuestos })).meses[1]!.impuestos).toHaveLength(1);
    expect(armarDineroPorMes(datos({ impuestos: declarado })).meses[1]!.impuestos).toEqual([]);
  });
});
