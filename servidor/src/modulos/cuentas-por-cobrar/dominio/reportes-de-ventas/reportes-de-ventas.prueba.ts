import { describe, expect, it } from 'vitest';
import { armarDescuentosYAnulaciones, armarPedidosSinEntregar } from './anulaciones.js';
import { armarFaltantesYSobrantes } from './cierres.js';
import { armarVentasDeControl } from './de-control.js';
import type {
  CierreLeido,
  LineaLeida,
  PedidoLeido,
  VencidoLeido,
  VentaAnuladaLeida,
  VentaLeida,
} from './filas-leidas.js';
import { armarVentasPorProducto, armarVentasSinDescarga } from './lineas.js';
import { armarVentasDelPeriodo } from './ventas.js';

const RANGO = { desde: '2026-02-01', hasta: '2026-02-28' };

const venta = (cambios: Partial<VentaLeida> = {}): VentaLeida => ({
  id: crypto.randomUUID(),
  fecha: '2026-02-03',
  fechaDeEntrega: '2026-02-03',
  fechaDeAnulacion: null,
  numero: 'CV-000001',
  clase: 'control',
  forma: 'Mostrador',
  caja: 'Caja uno',
  vendedor: 'Ana',
  cliente: 'Cliente',
  totalCentavos: 10000,
  motivoDeControl: null,
  regularizada: false,
  ...cambios,
});

const linea = (cambios: Partial<LineaLeida> = {}): LineaLeida => ({
  ventaId: 'venta',
  fecha: '2026-02-03',
  fechaDeAnulacion: null,
  numero: 'CV-000001',
  clase: 'control',
  caja: 'Caja uno',
  producto: 'Maíz',
  tipo: 'articulo',
  estadoDeDescarga: 'hecha',
  cantidad: '1.5000',
  totalCentavos: 1000,
  ingresoSinIvaCentavos: 1000,
  descuentoCentavos: 0,
  descuentoDadoPor: null,
  costoCentavos: 600,
  vendedor: 'Ana',
  ...cambios,
});

const totales = ({ totales }: { totales: { clave: string; valor: string }[] }) =>
  Object.fromEntries(totales.map(({ clave, valor }) => [clave, valor]));

describe('ventas del período', () => {
  const armar = (ventas: VentaLeida[], extra: { verControl?: boolean; sinFiltrar?: VentaLeida[] } = {}) =>
    armarVentasDelPeriodo({ rango: RANGO, ventas, clase: 'todas', verControl: true, ...extra });

  it('lo devuelto resta en la fecha de la devolución; anular la devolución lo vuelve a sumar en la suya', () => {
    const deEnero = venta({ fecha: '2026-01-10', fechaDeEntrega: '2026-01-10' });
    const devuelta = {
      ...{ fecha: '2026-02-05', fechaDeAnulacion: null, numero: '2026-1', motivo: 'Roto', venta: deEnero },
      ...{ totalCentavos: 2500, aLaDeudaCentavos: 0, entregadoCentavos: 2500, aFavorCentavos: 0 },
    };
    const anulada = { ...devuelta, fecha: '2026-01-20', fechaDeAnulacion: '2026-02-08', totalCentavos: 1000 };

    const reporte = armar([venta()], { devoluciones: [devuelta, anulada] });

    expect(totales(reporte)).toMatchObject({ ventas: '1', vendido: '100.00', devuelto: '15.00', neto: '85.00' });
  });

  it('una venta de enero anulada en febrero resta en febrero y un pedido sin entregar no cuenta', () => {
    const reporte = armar([
      venta(),
      venta({ fechaDeEntrega: '2026-01-10', fechaDeAnulacion: '2026-02-02', totalCentavos: 3000 }),
      venta({ fechaDeEntrega: null }),
    ]);
    expect(totales(reporte)).toEqual({
      ...{ ventas: '1', vendido: '100.00', anulado: '30.00', devuelto: '0.00', neto: '70.00' },
    });
  });

  it('«Por día» resta lo anulado el día de la anulación, no el de la entrega', () => {
    const porDia = armar([
      venta({ fechaDeEntrega: '2026-01-10', fechaDeAnulacion: '2026-02-02', totalCentavos: 3000 }),
      venta({ fechaDeEntrega: '2026-02-03', fechaDeAnulacion: '2026-02-20' }),
    ]).secciones.find(({ clave }) => clave === 'por-dia')!;
    expect(porDia.filas).toEqual([
      { grupo: '2026-02-02', ventas: 0, total: '-30.00' },
      { grupo: '2026-02-03', ventas: 1, total: '100.00' },
      { grupo: '2026-02-20', ventas: 0, total: '-100.00' },
    ]);
  });

  it('sin permiso de control, el detalle no las lista pero los totales sí las suman', () => {
    const reporte = armar([venta(), venta({ clase: 'formal' })], { verControl: false });
    expect(reporte.secciones.find(({ clave }) => clave === 'detalle')!.filas).toHaveLength(1);
    expect(totales(reporte)['neto']).toBe('200.00');
  });

  it('dice cuánto dejó fuera el filtro de caja, forma o vendedor', () => {
    const mia = venta();
    const reporte = armar([mia], { sinFiltrar: [mia, venta({ totalCentavos: 500 })] });
    expect(reporte.notas).toContain('Fuera del filtro de caja, forma o vendedor: Q 5.00 netos.');
  });
});

describe('ventas de control', () => {
  it('las anuladas se listan sin sumar y lo pendiente se totaliza aparte', () => {
    const reporte = armarVentasDeControl(
      [venta(), venta({ regularizada: true }), venta({ fechaDeAnulacion: '2026-02-04' })],
      { hoy: '2026-02-13' },
    );
    expect(totales(reporte)).toEqual({ ventas: '2', total: '200.00', pendientes: '1', totalPendiente: '100.00' });
    expect(reporte.secciones[0]!.filas).toHaveLength(3);
    expect(reporte.secciones[0]!.filas[0]).toMatchObject({ estado: 'Pendiente', dias: 10 });
  });
});

describe('productos, descuentos y costos', () => {
  it('sin permiso de costos no hay costo ni margen, y con una línea sin costo quedan en blanco', () => {
    const sinPermiso = armarVentasPorProducto([linea()], false);
    expect(sinPermiso.secciones[0]!.filas[0]).toEqual({
      producto: 'Maíz',
      cantidad: '1.5',
      ingreso: '10.00',
      ingresoSinIva: '10.00',
    });
    const incompleto = armarVentasPorProducto([linea(), linea({ costoCentavos: null })], true);
    expect(incompleto.secciones[0]!.filas[0]).toMatchObject({ cantidad: '3', costo: null, margen: null });
  });

  it('lo vendido bajo el costo solo sale con permiso de costos', () => {
    const datos = {
      lineas: [linea({ ingresoSinIvaCentavos: 500 })],
      ventasAnuladas: [],
      vencidos: null,
      verControl: true,
    };
    const claves = (verCostos: boolean) =>
      armarDescuentosYAnulaciones({ ...datos, verCostos }).secciones.map(({ clave }) => clave);
    expect(claves(true)).toContain('bajo-el-costo');
    expect(claves(false)).not.toContain('bajo-el-costo');
  });
});

describe('faltantes y sobrantes', () => {
  const cierre: CierreLeido = {
    caja: 'Caja uno',
    turno: '1',
    fecha: '2026-02-03',
    responsable: 'Ana',
    cerradoEn: '2026-02-03',
    fondoInicialCentavos: 0,
    esperadoCentavos: 1000,
    contadoCentavos: 900,
    diferenciaCentavos: -100,
    diferenciaDeChequesCentavos: 0,
    motivo: 'Falta',
    partidas: [],
  };

  it('por persona solo con su permiso: sin él, ningún renglón dice quién', () => {
    const sin = armarFaltantesYSobrantes([cierre], false);
    expect(JSON.stringify(sin)).not.toContain('Ana');
    expect(totales(sin)).toMatchObject({ faltantes: '1.00', sobrantes: '0.00' });
    expect(armarFaltantesYSobrantes([cierre], true).secciones.map(({ clave }) => clave)).toContain('personas');
  });

  it('un turno con el efectivo exacto y un cheque de menos también sale, en sus columnas', () => {
    const sinCheque = { ...cierre, diferenciaCentavos: 0, diferenciaDeChequesCentavos: -500000 };
    const reporte = armarFaltantesYSobrantes([sinCheque], false);
    expect(totales(reporte)).toMatchObject({ faltantes: '0.00', faltantesDeCheques: '5000.00' });
    expect(reporte.secciones[0]!.filas).toEqual([
      expect.objectContaining({ grupo: 'Caja uno', veces: 1, faltantesDeCheques: '5000.00' }),
    ]);
  });
});

describe('detalle de las ventas de control', () => {
  const formal = linea({ clase: 'formal', producto: 'Frijol' });
  const anulada: VentaAnuladaLeida = {
    ...{ fechaDeAnulacion: '2026-02-04', fecha: '2026-02-03', numero: 'CV-000001', clase: 'control' },
    ...{ caja: 'Caja uno', cliente: 'Cliente', totalCentavos: 700, motivo: 'Error', anuladaPor: 'Ana' },
    ...{ autorizadaPor: 'Ana', autoaprobada: true, destinoDeLaMercaderia: null },
  };
  const pedido: PedidoLeido = {
    ...{ fecha: '2026-02-03', numero: 'CV-000002', clase: 'control', cliente: 'Cliente', caja: 'Caja uno' },
    ...{ vendedor: 'Ana', totalCentavos: 900, pagadoCentavos: 100 },
  };

  it('sin el permiso no se listan en ningún reporte, pero suman en los totales', () => {
    const sinDescarga = armarVentasSinDescarga([linea(), formal], false);
    const descuentos = armarDescuentosYAnulaciones({
      lineas: [linea({ descuentoCentavos: 100, ingresoSinIvaCentavos: 100 })],
      ventasAnuladas: [anulada],
      vencidos: [],
      verCostos: true,
      verControl: false,
    });
    const pedidos = armarPedidosSinEntregar([pedido], { hoy: '2026-02-10', verControl: false });
    expect(sinDescarga.secciones[0]!.filas).toEqual([expect.objectContaining({ producto: 'Frijol' })]);
    expect(totales(sinDescarga)).toMatchObject({ lineas: '2', total: '20.00', lineasAnuladas: '0' });
    expect(descuentos.secciones.map(({ filas }) => filas)).toEqual([[], [], [], [], []]);
    expect(totales(descuentos)).toMatchObject({ descuentos: '1.00', anulado: '7.00' });
    expect(pedidos.secciones[0]!.filas).toEqual([]);
    expect(totales(pedidos)).toMatchObject({ pedidos: '1', total: '9.00' });
    expect(pedidos.notas).toEqual(['El detalle no lista las ventas de control; los totales sí las suman.']);
  });
});

describe('margen sin IVA', () => {
  it('se calcula con el ingreso sin IVA: Q105.00 cobrados con costo de Q100.00 son una pérdida', () => {
    const gravada = linea({ totalCentavos: 10500, ingresoSinIvaCentavos: 9375, costoCentavos: 10000 });
    expect(armarVentasPorProducto([gravada], true).secciones[0]!.filas[0]).toMatchObject({
      ingreso: '105.00',
      ingresoSinIva: '93.75',
      margen: '-6.25',
    });
    const reporte = armarDescuentosYAnulaciones({
      lineas: [gravada],
      ventasAnuladas: [],
      vencidos: null,
      verCostos: true,
      verControl: true,
    });
    expect(reporte.secciones.find(({ clave }) => clave === 'bajo-el-costo')!.filas).toHaveLength(1);
  });
});

describe('lotes vencidos autorizados', () => {
  const vencido: VencidoLeido = {
    fecha: '2026-02-03',
    numero: 'CV-000001',
    clase: 'formal',
    caja: 'Caja uno',
    producto: 'Maíz',
    lote: 'L-1',
    cantidad: '2',
    unidad: 'qq',
    motivo: 'Alimento para animales',
    vendedor: 'Ana',
    autorizadoPor: 'Luis',
  };
  const armar = (vencidos: VencidoLeido[] | null, verControl = true) =>
    armarDescuentosYAnulaciones({ lineas: [], ventasAnuladas: [], vencidos, verCostos: false, verControl });
  const seccion = (reporte: ReturnType<typeof armar>) =>
    reporte.secciones.find(({ clave }) => clave === 'lotes-vencidos');

  it('dice qué salió, para qué y quién respondió', () => {
    expect(seccion(armar([vencido]))!.filas).toEqual([
      {
        ...{ fecha: '2026-02-03', numero: 'CV-000001', caja: 'Caja uno', producto: 'Maíz', lote: 'L-1' },
        ...{ cantidad: '2 qq', motivo: 'Alimento para animales', vendedor: 'Ana', autorizadoPor: 'Luis' },
      },
    ]);
  });

  it('sin ver control no lista las de control, y con Inventarios apagado la sección no sale', () => {
    expect(seccion(armar([{ ...vencido, clase: 'control' }], false))!.filas).toEqual([]);
    expect(seccion(armar(null))).toBeUndefined();
  });
});

describe('bienes sin descarga', () => {
  it('lo anulado que nunca salió va aparte y no se suma con lo vigente', () => {
    const anulada = linea({ fechaDeAnulacion: '2026-02-10', estadoDeDescarga: 'no_aplica', totalCentavos: 500 });
    const reporte = armarVentasSinDescarga([linea({ estadoDeDescarga: 'pendiente' }), anulada], true);

    expect(totales(reporte)).toEqual({ lineas: '1', total: '10.00', lineasAnuladas: '1', totalAnulado: '5.00' });
    expect(reporte.secciones[0]!.filas).toHaveLength(1);
    expect(reporte.secciones[1]!.filas).toEqual([expect.objectContaining({ fechaDeAnulacion: '2026-02-10' })]);
  });
});
