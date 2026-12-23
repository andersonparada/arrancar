import { describe, expect, it } from 'vitest';
import { armarDescuentosYAnulaciones } from './anulaciones.js';
import { armarFaltantesYSobrantes } from './cierres.js';
import { armarVentasDeControl } from './de-control.js';
import type { CierreLeido, LineaLeida, VentaLeida } from './filas-leidas.js';
import { armarVentasPorProducto } from './lineas.js';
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
  numero: 'CV-000001',
  clase: 'control',
  caja: 'Caja uno',
  producto: 'Maíz',
  tipo: 'articulo',
  estadoDeDescarga: 'hecha',
  cantidad: '1.5000',
  totalCentavos: 1000,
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

  it('una venta de enero anulada en febrero resta en febrero y un pedido sin entregar no cuenta', () => {
    const reporte = armar([
      venta(),
      venta({ fechaDeEntrega: '2026-01-10', fechaDeAnulacion: '2026-02-02', totalCentavos: 3000 }),
      venta({ fechaDeEntrega: null }),
    ]);
    expect(totales(reporte)).toEqual({ ventas: '1', vendido: '100.00', anulado: '30.00', neto: '70.00' });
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
    expect(sinPermiso.secciones[0]!.filas[0]).toEqual({ producto: 'Maíz', cantidad: '1.5', ingreso: '10.00' });
    const incompleto = armarVentasPorProducto([linea(), linea({ costoCentavos: null })], true);
    expect(incompleto.secciones[0]!.filas[0]).toMatchObject({ cantidad: '3', costo: null, margen: null });
  });

  it('lo vendido bajo el costo solo sale con permiso de costos', () => {
    const datos = { lineas: [linea({ totalCentavos: 500 })], ventasAnuladas: [] };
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
    expect(totales(sin)).toEqual({ faltantes: '1.00', sobrantes: '0.00' });
    expect(armarFaltantesYSobrantes([cierre], true).secciones.map(({ clave }) => clave)).toContain('personas');
  });
});
