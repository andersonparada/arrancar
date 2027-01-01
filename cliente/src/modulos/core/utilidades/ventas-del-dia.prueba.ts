import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  avisoDelMes,
  avisosDeLasQueNoVan,
  buscarEnElDia,
  establecimientoPropuesto,
  ventasQueYaSonOpcion,
  establecimientosDe,
  faltaDeLoMarcado,
  respuestaDelDia,
  sumaDe,
  textoDeDiferencia,
  juntarLoDelDia,
  marcadasDelEstablecimiento,
  textoDeLaOpcionDelDia,
  textoDeListo,
  textoDelDiaPropuesto,
  textoDeMarcadas,
  textoDeVentaAparte,
  textoDeLaPreguntaDelDia,
  type LoDelDia,
  type LoMarcado,
  type VentaElegible,
} from './ventas-del-dia';

beforeEach(() => setActivePinia(createPinia()));

/** El formato de montos separa la Q con un espacio que no se parte. */
const plano = (texto: string) => texto.replace(/\u00a0/g, ' ');

const venta = (ventaId: string, cambios: Partial<VentaElegible> = {}): VentaElegible => ({
  ...{ ventaId, numero: ventaId, cajaId: 'c1', caja: 'Caja 1', localidadId: 'l1' },
  ...{ totalCentavos: 2000, marcada: true, dia: '2027-01-01' },
  ...cambios,
});

const ventas = [
  venta('1'),
  venta('2', { caja: 'Caja 2', cajaId: 'c2', totalCentavos: 1000 }),
  venta('3', { marcada: false, totalCentavos: 4000 }),
  venta('4', { localidadId: 'l2', caja: 'Sucursal', totalCentavos: 500 }),
  venta('5', { dia: '2026-12-31' }),
];

const marcado = (cambios: Partial<LoMarcado> = {}): LoMarcado => ({
  ...{ ventas, ids: ['1', '2'], motivo: '', totalCentavos: 3000, deOtraCaja: false },
  ...cambios,
});

describe('las ventas por establecimiento', () => {
  const grupos = establecimientosDe(ventas.slice(0, 4));

  it('junta las cajas de uno y solo las marcadas', () => {
    expect(grupos.map(({ cajas, totalCentavos }) => [cajas, totalCentavos])).toEqual([
      ['Caja 1 y Caja 2', 3000],
      ['Sucursal', 500],
    ]);
  });

  it('propone el único que cuadra, y ninguno si hay una venta suelta o dos cuadran', () => {
    expect(establecimientoPropuesto(grupos, 500, false)?.clave).toBe('l2');
    expect(establecimientoPropuesto(grupos, 999, false)).toBeNull();
    expect(establecimientoPropuesto(grupos.slice(0, 1), 999, false)?.clave).toBe('l1');
    expect(establecimientoPropuesto(grupos, 500, true)).toBeNull();
  });

  it('dice la pregunta con lo que suman o con la diferencia', () => {
    expect(plano(textoDeLaPreguntaDelDia(grupos[0]!, '2027-01-01', 3000))).toContain(
      'Hay 2 ventas pequeñas del 01/01/2027 sin factura, en Caja 1 y Caja 2. Suman Q 30.00, igual que esta factura.',
    );
    expect(plano(textoDeDiferencia(61200, 60000, 38))).toBe(
      'Las ventas suman Q 612.00 y la factura es de Q 600.00. Sobran Q 12.00.',
    );
    expect(plano(textoDeDiferencia(100, 101, 2))).toContain('Faltan Q 0.01.');
  });
});

describe('las que ya son una opción de la pregunta', () => {
  const ventas = [
    venta('a', { localidadId: 'l1' }),
    venta('b', { localidadId: 'l1' }),
    venta('c', { localidadId: 'l2' }),
  ];

  it('la única de un establecimiento no se ofrece otra vez como venta suelta', () => {
    expect([...ventasQueYaSonOpcion(ventas, 3)]).toEqual(['c']);
  });

  it('la única del día tampoco, venga o no marcada', () => {
    expect([...ventasQueYaSonOpcion([venta('a', { marcada: false })], 1)]).toEqual(['a']);
  });
});

describe('usar lo marcado', () => {
  it('con la suma exacta de un día no pide motivo', () => {
    expect(faltaDeLoMarcado(marcado())).toBeNull();
    expect(respuestaDelDia(marcado({ motivo: 'sobra' }))).toEqual({ ventasAnotadas: ['1', '2'], facturaDelDia: true });
  });

  it('con diferencia o varios días pide el motivo y lo manda', () => {
    const conDiferencia = marcado({ totalCentavos: 3001 });
    expect(faltaDeLoMarcado(conDiferencia)).toBe('Escriba el motivo.');
    expect(respuestaDelDia({ ...conDiferencia, motivo: ' redondeo ' }).motivoDeLaFacturaDelDia).toBe('redondeo');
    expect(faltaDeLoMarcado(marcado({ ids: ['1', '5'], totalCentavos: 4000 }))).toContain('meses distintos');
  });

  it('no registra con diferencia si hay cajas que no se ven, ni sin ventas o con más de 500', () => {
    expect(faltaDeLoMarcado(marcado({ totalCentavos: 1, motivo: 'x', deOtraCaja: true }))).toContain('que las vea');
    expect(faltaDeLoMarcado(marcado({ deOtraCaja: true }))).toBeNull();
    expect(faltaDeLoMarcado(marcado({ ids: [] }))).toBe('Marque las ventas.');
    const muchas = Array.from({ length: 501 }, (_, i) => `${i}`);
    expect(faltaDeLoMarcado(marcado({ ids: muchas }))).toContain('hasta 500');
    expect(sumaDe(ventas, ['1', '3'])).toBe(6000);
  });
});

describe('los avisos', () => {
  const dia = { noEntran: 2, limiteCentavos: 5000, sinMarcar: 1 } as LoDelDia;

  it('cuentan las que no van con el límite del servidor', () => {
    expect(avisosDeLasQueNoVan(dia).map(plano)).toEqual([
      '2 ventas de Q 50.00 o más no entran: cada una lleva su propia factura.',
      '1 venta de un cliente con NIT viene sin marcar: márquela si no pidió factura.',
    ]);
  });

  it('dice el mes del impuesto solo si las ventas son de un mes anterior', () => {
    expect(avisoDelMes(['2026-12-31'], '2027-01-01')).toContain('el mes de las ventas');
    expect(avisoDelMes(['2027-01-01'], '2027-01-02')).toBeNull();
  });

  it('busca por número o monto y dice cuántas quedaron', () => {
    expect(buscarEnElDia(ventas, '40.00').map(({ ventaId }) => ventaId)).toEqual(['3']);
    expect(buscarEnElDia(ventas, ' ')).toHaveLength(5);
    expect(textoDeListo(38, 'A-123')).toBe('Listo. 38 ventas quedaron con su factura A-123.');
  });
});

describe('con una sola venta', () => {
  const grupo = establecimientosDe([venta('1')])[0]!;

  it('la opción, la pregunta y el pie van en singular', () => {
    expect(plano(textoDeLaOpcionDelDia(grupo))).toBe('La venta pequeña del día en Caja 1 · Q 20.00');
    expect(plano(textoDeLaPreguntaDelDia(grupo, '2027-01-01', 2000))).toContain(
      'Hay 1 venta pequeña del 01/01/2027 sin factura, en Caja 1. Suma Q 20.00, igual que esta factura.',
    );
    expect(plano(textoDeLaPreguntaDelDia(grupo, '2027-01-01', 2500))).toContain(
      'La venta suma Q 20.00 y la factura es de Q 25.00. Faltan Q 5.00.',
    );
    expect([textoDeMarcadas(1), textoDeMarcadas(38)]).toEqual(['1 marcada', '38 marcadas']);
    expect(textoDeVentaAparte(1)).toContain('aparte de esa.');
  });
});

describe('otros días', () => {
  it('dice por qué se propone uno anterior', () => {
    expect(textoDelDiaPropuesto('2027-01-04', '2027-01-02')).toBe(
      'El día de la factura (4 de enero) no hay ventas pequeñas sin factura. Estas son del 2 de enero. ' +
        'Si no son, cambie el día.',
    );
  });

  it('suma sus avisos y marca solo el establecimiento escogido', () => {
    const dia = { noEntran: 1, sinMarcar: 0, deOtraCaja: 2 } as LoDelDia;

    expect(juntarLoDelDia(dia, [dia])).toMatchObject({ noEntran: 2, deOtraCaja: 4 });
    expect(marcadasDelEstablecimiento(ventas, 'l2')).toEqual(['4']);
    expect(marcadasDelEstablecimiento(ventas, null)).toEqual(['1', '2', '4', '5']);
  });
});
