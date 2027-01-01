import { describe, expect, it } from 'vitest';
import type { VentasSinFacturaEnContabilidad } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { armarPendientesDeFactura, type DatosDePendientes } from './armar.js';
import type { FacturaDelDiaLeida, VentaSinFacturaLeida } from './tipos.js';

const linea = (id: string, totalCentavos: number) => ({
  ...{ id, tipo: 'bien', claseFiscal: 'gravada', totalCentavos },
});

const venta = (id: string, cambios: Partial<VentaSinFacturaLeida> = {}): VentaSinFacturaLeida => ({
  ...{ id, entregada: '2027-01-10', numero: id, caja: 'Caja 1', cliente: 'CF', totalCentavos: 11200 },
  ...{ clase: 'control', motivoDeControl: 'contingencia', regimenIva: 'general' },
  ...{ anulada: null, ajustada: null, certificada: null, devoluciones: [], facturas: [] },
  lineas: [linea(`${id}-1`, cambios.totalCentavos ?? 11200)],
  ...cambios,
});

const devolucion = (fecha: string, montoCentavos: number, ivaCentavos: number) => ({
  ...{ id: `d-${fecha}`, fecha, anulada: null, totalCentavos: montoCentavos, porRegularizar: false },
  filas: [{ lineaId: 'V2-1', montoCentavos, ivaCentavos }],
});

const factura = (fecha: string, periodo = `${fecha.slice(0, 7)}-01`) => ({
  ...{ documentoId: `f-${fecha}`, factura: 'A-45', fecha, periodo, anulada: null },
});

/** El ejemplo de D3 del contador: ventas de bienes de enero. */
const EJEMPLO = [
  venta('V1'),
  venta('V2', { devoluciones: [devolucion('2027-01-20', 3360, 360)] }),
  venta('V3', { facturas: [factura('2027-01-20')] }),
  venta('V4', { totalCentavos: 5600, anulada: '2027-01-25' }),
  venta('V5', { facturas: [factura('2027-02-10', '2027-01-01')] }),
];

const movimiento = (documentoId: string | null, fecha: string, montoCentavos: number) => ({
  ...{ documentoId, fecha, montoCentavos, numero: 1, glosa: 'Partida', deVenta: documentoId !== null },
});

const MOVIMIENTOS = [
  movimiento('V1', '2027-01-10', 1200),
  movimiento('V2', '2027-01-10', 1200),
  movimiento('d-2027-01-20', '2027-01-20', -360),
  movimiento('V3', '2027-01-10', 1200),
  movimiento('f-2027-01-20', '2027-01-20', -1200),
  movimiento('V4', '2027-01-10', 600),
  movimiento('V4', '2027-01-25', -600),
  movimiento('V5', '2027-01-10', 1200),
  movimiento('f-2027-02-10', '2027-02-10', -1200),
];

const contabilidad = (cambios: Partial<VentasSinFacturaEnContabilidad> = {}): VentasSinFacturaEnContabilidad => ({
  ...{ cuenta: '2.1.30 IVA pendiente de documentar', movimientos: MOVIMIENTOS, conError: [] },
  ...cambios,
});

const datos = (hasta: string, cambios: Partial<DatosDePendientes> = {}): DatosDePendientes => ({
  ...{ hasta, ventas: EJEMPLO, contabilidad: contabilidad(), regimenIva: 'general' },
  ...{ delDia: null, conLibro: true, verTodas: true },
  ...cambios,
});

const totales = (cuerpo: ReturnType<typeof armarPendientesDeFactura>) =>
  Object.fromEntries(cuerpo.totales.map(({ clave, valor }) => [clave, valor]));
const seccion = (cuerpo: ReturnType<typeof armarPendientesDeFactura>, clave: string) =>
  cuerpo.secciones.find((s) => s.clave === clave)?.filas ?? [];
const estados = (cuerpo: ReturnType<typeof armarPendientesDeFactura>) =>
  seccion(cuerpo, 'ventas').map(({ numero, pendiente, estado }) => [numero, pendiente, estado]);

describe('Ventas pendientes de factura, régimen general', () => {
  it('al 31 de enero cuadra con la cuenta y separa lo que falta en el Libro', () => {
    const cuerpo = armarPendientesDeFactura(datos('2027-01-31'));

    expect(totales(cuerpo)).toEqual({
      ...{ iva: '32.40', falta: '20.40' },
      ...{ segunVentas: '32.40', segunContabilidad: '32.40' },
    });
    expect(estados(cuerpo)).toEqual([
      ['V1', '12.00', 'Sin factura'],
      ['V2', '8.40', 'Sin factura'],
      ['V5', '12.00', 'Facturada después: A-45 del 10 de febrero'],
    ]);
    expect(seccion(cuerpo, 'ventas')[2]?.mesDelImpuesto).toBe('enero de 2027');
    expect(cuerpo.notas).toContain('Coinciden.');
  });

  it('al 28 de febrero ya no sale la facturada', () => {
    const cuerpo = armarPendientesDeFactura(datos('2027-02-28'));

    expect(totales(cuerpo)).toMatchObject({ iva: '20.40', falta: '20.40', segunContabilidad: '20.40' });
  });

  it('la partida manual y el IVA ya pagado dejan diferencia, monto al revés y el movimiento a la vista', () => {
    const movimientos = [...MOVIMIENTOS, movimiento(null, '2027-01-31', -5000)];
    const cuerpo = armarPendientesDeFactura(datos('2027-01-31', { contabilidad: contabilidad({ movimientos }) }));

    expect(totales(cuerpo).segunContabilidad).toBe('-17.60');
    expect(cuerpo.notas).toContain('No coinciden: Q50.00 de diferencia.');
    expect(cuerpo.notas).toContain('Este monto está al revés. Revíselo con su contador.');
    expect(seccion(cuerpo, 'movimientos')).toMatchObject([{ monto: '-50.00' }]);
  });

  it('la factura ligada con error en Contabilidad sigue saliendo con su saldo', () => {
    const movimientos = MOVIMIENTOS.filter(({ documentoId }) => documentoId !== 'f-2027-01-20');
    const conError = [{ documentoId: 'f-2027-01-20', sinRegla: false }];
    const cuerpo = armarPendientesDeFactura(
      datos('2027-01-31', { contabilidad: contabilidad({ movimientos, conError }) }),
    );

    expect(estados(cuerpo)).toContainEqual(['V3', '12.00', 'Su factura tiene un error en Contabilidad']);
    expect(totales(cuerpo)).toMatchObject({ segunVentas: '44.40', segunContabilidad: '44.40', falta: '20.40' });
  });

  it('manda la fecha de la partida: con el mes cerrado pasa al primer día abierto', () => {
    const movimientos = [movimiento('V1', '2027-02-01', 1200)];
    const cambios = { ventas: [venta('V1')], contabilidad: contabilidad({ movimientos }) };

    expect(estados(armarPendientesDeFactura(datos('2027-01-31', cambios)))).toEqual([]);
    expect(estados(armarPendientesDeFactura(datos('2027-02-01', cambios)))).toHaveLength(1);
  });

  it('lo que todavía no se registra solo va aparte y no suma', () => {
    const conError = [{ documentoId: 'V1', sinRegla: true }];
    const cambios = { ventas: [venta('V1')], contabilidad: contabilidad({ movimientos: [], conError }) };
    const cuerpo = armarPendientesDeFactura(datos('2027-01-31', cambios));

    expect(totales(cuerpo)).toMatchObject({ iva: '0.00', segunContabilidad: '0.00' });
    expect(seccion(cuerpo, 'sinPartida')).toHaveLength(1);
  });

  it('sin ver todas las cajas no compara; con Contabilidad apagada no la nombra', () => {
    const parcial = armarPendientesDeFactura(datos('2027-01-31', { verTodas: false }));
    const apagada = armarPendientesDeFactura(datos('2027-01-31', { contabilidad: null }));

    expect(totales(parcial).segunContabilidad).toBeUndefined();
    expect(parcial.notas?.join(' ')).toContain('hay que ver todas');
    expect(totales(apagada)).toEqual({ iva: '32.40', falta: '20.40' });
    expect(apagada.notas?.join(' ')).not.toContain('Contabilidad');
  });

  it('la certificada después del corte ya está en el Libro: no falta y dice con qué factura', () => {
    const certificada = factura('2027-02-05', '2027-01-01');
    const ventas = [venta('F1', { clase: 'formal', motivoDeControl: null, ajustada: '2027-01-31', certificada })];
    const cambios = { ventas, contabilidad: null };
    const enero = armarPendientesDeFactura(datos('2027-01-31', cambios));

    expect(totales(enero)).toEqual({ iva: '12.00', falta: '0.00' });
    expect(seccion(enero, 'ventas')).toMatchObject([
      {
        ...{ estado: 'Facturada después: A-45 del 5 de febrero', factura: 'A-45' },
        ...{ fechaDeLaFactura: '2027-02-05', mesDelImpuesto: 'enero de 2027' },
      },
    ]);
    expect(estados(armarPendientesDeFactura(datos('2027-02-28', cambios)))).toEqual([]);
  });

  it('sin nada pendiente lo dice', () => {
    const cuerpo = armarPendientesDeFactura(datos('2027-01-31', { ventas: [], contabilidad: null }));

    expect(cuerpo.notas).toContain('No hay ventas pendientes de factura a esa fecha.');
  });
});

const delDia = (totalCentavos: number, hoyCentavos: number, motivo: string | null): FacturaDelDiaLeida => ({
  ...{ factura: 'A-123', desde: '2027-02-05', hasta: '2027-02-05', motivo },
  ...{ totalCentavos, ligadoCentavos: 69200, hoyCentavos },
});

describe('Ventas pendientes de factura, pequeño contribuyente', () => {
  const ventas = [venta('P1', { entregada: '2027-02-07', regimenIva: 'pequeno_contribuyente', totalCentavos: 5000 })];
  const facturas = [delDia(69200, 67200, null), delDia(70000, 69200, 'Redondeo'), delDia(68000, 69200, 'Fiado')];
  const cuerpo = armarPendientesDeFactura(
    datos('2027-02-28', {
      ...{ ventas, contabilidad: null, regimenIva: 'pequeno_contribuyente' },
      delDia: { facturas, facturadoCentavos: 207200 },
    }),
  );

  it('muestra solo su sección, sin columnas de IVA', () => {
    expect(cuerpo.secciones.map(({ clave }) => clave)).toEqual(['ventasDePequeno', 'facturasDelDia', 'resumen']);
    expect(cuerpo.secciones[0]?.titulo).toBe('Ventas sin factura');
    expect(totales(cuerpo)).toEqual({ sinFactura: '50.00' });
  });

  it('calcula la diferencia con las ventas de hoy y su motivo', () => {
    expect(seccion(cuerpo, 'facturasDelDia').map(({ diferencia, motivo }) => [diferencia, motivo])).toEqual([
      ['Facturó Q20.00 de más', 'Devolución después de la factura'],
      ['Facturó Q8.00 de más', 'Redondeo'],
      ['Facturó Q12.00 de menos', 'Fiado'],
    ]);
  });

  it('concilia lo facturado con lo vendido', () => {
    expect(seccion(cuerpo, 'resumen').map(({ monto }) => monto)).toEqual([
      ...['2072.00', '-28.00', '12.00', '50.00', '2106.00'],
    ]);
  });

  it('sin ver todas las cajas dice por qué faltan las facturas del día, sin nombrarlas con el Libro apagado', () => {
    const pequeno = { regimenIva: 'pequeno_contribuyente', ventas, contabilidad: null, verTodas: false };
    const parcial = armarPendientesDeFactura(datos('2027-02-28', pequeno));
    const sinLibro = armarPendientesDeFactura(datos('2027-02-28', { ...pequeno, conLibro: false }));

    expect(parcial.notas).toEqual([
      'Solo ve las ventas de sus cajas. Las facturas del día y el resumen del mes solo salen para quien ve todas las cajas.',
    ]);
    expect(sinLibro.notas).toEqual(['Solo ve las ventas de sus cajas.']);
  });
});
