import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { DetalleDeNovedad, LineaImprimible, ReciboImprimible } from '../dto/impresion.dto.js';
import { armarBoleta } from './boleta-de-pago.js';
import { conSuUnidad } from './explicacion-de-la-linea.js';
import { hojasDelReporte } from './hojas-del-reporte.js';
import { nitConGuion } from './marcas-del-impreso.js';
import { armarReporteDePlanilla } from './reporte-de-planilla.js';

const septimo = (cambios: Partial<LineaImprimible> = {}) =>
  lineaDePrueba({
    nombreDelConcepto: 'Séptimo día',
    origen: 'sistema',
    cantidad: '6.00',
    valor: '6.0000',
    base: '789.48',
    monto: '131.58',
    semanaDesde: '2026-03-02',
    ...cambios,
  });

const bonificacion = (cambios: Partial<LineaImprimible> = {}) =>
  lineaDePrueba({
    nombreDelConcepto: 'Bonificación incentivo',
    naturaleza: 'bonificacion_incentivo',
    origen: 'sistema',
    cantidad: '7.00',
    valor: '250.00',
    monto: '58.33',
    ...cambios,
  });

const sueldo = (cambios: Partial<LineaImprimible> = {}) =>
  lineaDePrueba({ origen: 'condicion', cantidad: '15.00', valor: '4200.00', monto: '2100.00', ...cambios });

const SIN_PASAR_DEL_TOPE = 'Según sus días y su jornada, sin pasar de Q 250.00 al mes';

const filaDe = (linea: LineaImprimible, recibo: Partial<ReciboImprimible> = {}) =>
  armarBoleta(reciboDePrueba({ ...recibo, lineas: [linea] }), { mostrarAportesPatronales: false, detalle: [] })
    .ingresos[0]!;

describe('el recibo de pago solo multiplica cuando la cuenta da el importe', () => {
  it('el séptimo es un día, y la nota dice lo ganado entre el divisor', () => {
    expect(filaDe(septimo())).toMatchObject({
      detalle: '1 día × 131.58',
      nota: 'Semana del 02/03/2026: Q 789.48 ganados ÷ 6 días',
    });
  });

  it('si trabajó más días que el divisor, el séptimo es el promedio y la nota lo dice', () => {
    expect(filaDe(septimo({ cantidad: '7.00', monto: '112.78' }))).toMatchObject({
      nota: 'Semana del 02/03/2026: Q 789.48 ganados ÷ 7 días',
    });
  });

  it('el séptimo proporcional no dice «1 día»', () => {
    const cinco = septimo({ cantidad: '5.00', base: '640.00', monto: '106.67' });

    expect(filaDe(cinco)).toMatchObject({ detalle: '', nota: 'Semana del 02/03/2026: Q 640.00 ganados ÷ 6 días' });
  });

  it('el promedio de días con más de dos decimales no es una diferencia, y no imprime una división que no da', () => {
    const fraccionado = septimo({ cantidad: '5.63', valor: '5.0000', monto: '140.35' });

    expect(filaDe(fraccionado)).toMatchObject({
      detalle: '1 día × 140.35',
      nota: 'Semana del 02/03/2026: promedio por día trabajado de Q 789.48 ganados',
    });
  });

  it('la complementaria que paga la diferencia no imprime una división que no da', () => {
    expect(filaDe(septimo({ monto: '21.00' }))).toMatchObject({
      detalle: '',
      nota: 'Completa el séptimo de la semana del 02/03/2026; una parte ya se pagó en otra planilla',
    });
  });

  it('la bonificación son los días por lo que toca cada día', () => {
    expect(filaDe(bonificacion())).toMatchObject({
      detalle: '7 días × 8.3333',
      nota: 'Q 250.00 al mes ÷ 30 días',
    });
  });

  it.each([
    ['1.17', '9.72'],
    ['2.33', '19.44'],
    ['4.67', '38.89'],
    ['5.83', '48.61'],
  ])('los %s días de una semana incompleta no son un tope del mes', (cantidad, monto) => {
    expect(filaDe(bonificacion({ cantidad, monto }))).toMatchObject({
      detalle: `${cantidad} días`,
      nota: 'Q 250.00 al mes ÷ 30 días',
    });
  });

  it('a media jornada, los días con fracción siguen siendo «proporcional a su jornada»', () => {
    const proporcional = bonificacion({ cantidad: '5.83', monto: '24.31' });

    expect(filaDe(proporcional, { horasSemanales: '22.0' })).toMatchObject({
      detalle: '5.83 días',
      nota: 'Proporcional a su jornada',
    });
  });

  it('el sueldo de días con fracción también dice de dónde sale', () => {
    expect(filaDe(sueldo({ cantidad: '5.83', monto: '816.67' }))).toMatchObject({
      detalle: '5.83 días',
      nota: 'Q 4,200.00 al mes ÷ 30 días',
    });
  });

  it('cuando ninguna cuenta única la explica, no afirma por qué fue menos y no multiplica', () => {
    const recortada = bonificacion({ cantidad: '15.00', monto: '40.00' });

    expect(filaDe(recortada)).toMatchObject({ detalle: '15 días', nota: SIN_PASAR_DEL_TOPE });
  });

  it('dice «proporcional a su jornada» solo si las horas semanales dan el importe', () => {
    const proporcional = bonificacion({ cantidad: '15.00', monto: '62.50' });

    expect(filaDe(proporcional, { horasSemanales: '22.0' })).toMatchObject({
      detalle: '15 días',
      nota: 'Proporcional a su jornada',
    });
  });

  it('la jornada parcial pagada completa que llega al tope del mes no dice que es proporcional', () => {
    const quinta = bonificacion({ cantidad: '7.00', monto: '16.68' });

    expect(filaDe(quinta, { horasSemanales: '22.0' })).toMatchObject({ nota: SIN_PASAR_DEL_TOPE });
    expect(filaDe(bonificacion(), { horasSemanales: '22.0' })).toMatchObject({ nota: 'Q 250.00 al mes ÷ 30 días' });
  });

  it.each([
    ['30.00', '6000.00'],
    ['31.00', '6000.00'],
  ])('el mes completo de %s días no muestra una división', (cantidad, monto) => {
    expect(filaDe(sueldo({ valor: '6000.00', cantidad, monto }))).toMatchObject({ nota: 'Sueldo del mes completo' });
  });

  it('el sueldo mensual no dice «15 × 4,200.00»', () => {
    expect(filaDe(sueldo())).toMatchObject({ detalle: '15 días', nota: 'Q 4,200.00 al mes ÷ 30 días' });
    expect(filaDe(sueldo({ valor: '2100.00', monto: '2100.00' }))).toMatchObject({
      nota: 'Q 2,100.00 por quincena ÷ 15 días',
    });
  });

  it('pagado el mes entero dice que es el sueldo completo, sin una división que no da el importe', () => {
    expect(filaDe(sueldo({ cantidad: '30.00', valor: '6000.00', monto: '6000.00' }))).toMatchObject({
      detalle: '30 días',
      nota: 'Sueldo del mes completo',
    });
  });

  it('la línea cuyo producto da el importe se queda como estaba, y la ajustada a mano lo dice', () => {
    expect(filaDe(lineaDePrueba({ monto: '550.00' }))).toMatchObject({ detalle: '5.00 × 110.00' });
    expect(filaDe(lineaDePrueba({ monto: '500.00', motivoDeAjuste: 'Acuerdo' }))).toMatchObject({
      detalle: '',
      nota: 'Monto ajustado por la empresa',
    });
  });

  it('la constancia (sin detalle) conserva su texto', () => {
    const recibo = reciboDePrueba({ lineas: [septimo()] });

    expect(armarBoleta(recibo, { mostrarAportesPatronales: false }).ingresos).toEqual([
      { descripcion: 'Séptimo día', detalle: '6.00 × 6.00', monto: '131.58' },
    ]);
  });
});

const asueto = (cambios: Partial<LineaImprimible>) =>
  septimo({ nombreDelConcepto: 'Asueto pagado', valor: null, cantidad: '1.00', base: '131.59', ...cambios });

describe('el asueto en el recibo', () => {
  it('entero o de medio día, multiplica cuando la cuenta da el importe', () => {
    expect(filaDe(asueto({ monto: '131.59' }))).toMatchObject({ detalle: '1 día × 131.59' });
    expect(filaDe(asueto({ cantidad: '0.50', base: '131.58', monto: '65.79' }))).toMatchObject({
      detalle: '0.50 días × 131.58',
    });
  });

  it('el medio día a un centavo de la cuenta no es una diferencia de la semana', () => {
    expect(filaDe(asueto({ cantidad: '0.50', monto: '65.79' }))).toMatchObject({
      detalle: '0.50 días',
      nota: 'Medio día de Q 131.59',
    });
  });

  it('lo que completa a lo ya pagado sí es la diferencia de la semana', () => {
    for (const cantidad of ['1.00', '0.50']) {
      expect(filaDe(asueto({ cantidad, monto: '4.20' }))).toMatchObject({
        detalle: '',
        nota: 'Completa el asueto de la semana del 02/03/2026; una parte ya se pagó en otra planilla',
      });
    }
  });
});

const tarea = (id: string, datos: { cantidad: string; valor: string | null; monto: string }) =>
  lineaDePrueba({ id, novedadId: id, conceptoId: 'destajo', nombreDelConcepto: 'Destajo', ...datos });

const novedad = (novedadId: string, cambios: Partial<DetalleDeNovedad> = {}): DetalleDeNovedad => ({
  novedadId,
  fecha: '2026-01-12',
  clase: 'unidades',
  labores: [],
  unidad: 'Caja',
  causa: null,
  parte: '1.0000',
  pagadaAparte: false,
  ...cambios,
});

const agrupada = (lineas: LineaImprimible[], detalle: DetalleDeNovedad[]) =>
  armarBoleta(reciboDePrueba({ lineas }), { mostrarAportesPatronales: false, detalle }).ingresos[0]!;

describe('las filas que juntan varias líneas', () => {
  it('el destajo de un precio dice cuántas unidades y a cómo, no en cuántos días', () => {
    const fila = agrupada([tarea('a', { cantidad: '23.00', valor: '6.5000', monto: '149.50' })], [novedad('a')]);

    expect(fila).toMatchObject({ detalle: '23 cajas × 6.50' });
    expect(fila.nota).toBeUndefined();
  });

  it('con varios precios o unidades no multiplica y manda a ver el detalle', () => {
    const lineas = [
      tarea('a', { cantidad: '10.00', valor: '6.5000', monto: '65.00' }),
      tarea('b', { cantidad: '2.00', valor: '7.0000', monto: '14.00' }),
    ];

    expect(agrupada(lineas, [novedad('a'), novedad('b')])).toMatchObject({
      detalle: '12 cajas',
      nota: 'Vea el detalle de lo trabajado',
    });
    expect(agrupada(lineas, [novedad('a'), novedad('b', { unidad: 'quintal' })])).toMatchObject({ detalle: '' });
  });

  it('el jornal sin precio guardado lo deduce si todos los días valen lo mismo', () => {
    const lineas = ['a', 'b'].map((id) => tarea(id, { cantidad: '1.00', valor: null, monto: '128.00' }));
    const dias = ['a', 'b'].map((id) => novedad(id, { clase: 'dias', unidad: null }));

    expect(agrupada(lineas, dias)).toMatchObject({ detalle: '2 días × 128.00' });
  });

  it('escribe la unidad en plural solo cuando se puede', () => {
    expect(['árbol', 'quintal', 'galón', 'qq', 'saco'].map((unidad) => conSuUnidad('2.00', unidad))).toEqual([
      '2 árboles',
      '2 quintales',
      '2 galones',
      '2 qq',
      '2 sacos',
    ]);
  });
});

describe('las fechas y el NIT de lo que se entrega', () => {
  it('el NIT lleva su guion, y uno que no valida sale como está', () => {
    expect(nitConGuion('12345679')).toBe('1234567-9');
    expect(nitConGuion('12345678')).toBe('12345678');
  });

  it('el Excel de la planilla escribe las fechas dd/mm/aaaa y el NIT con guion', () => {
    const planilla = {
      numero: 1,
      anio: 2026,
      desde: '2026-12-14',
      hasta: '2026-12-20',
      fechaDePago: '2026-12-21',
      estado: 'aprobada' as const,
      tipo: 'ordinaria' as const,
      grupo: 'Semanal',
    };
    const empresa = { nombre: 'Finca', nit: '12345679' };

    const [, datos] = hojasDelReporte(armarReporteDePlanilla({ planilla, empresa, recibos: [reciboDePrueba()] }));

    expect(datos!.filas).toEqual(
      expect.arrayContaining([
        ['NIT', '1234567-9'],
        ['Desde', '14/12/2026'],
        ['Pago previsto', '21/12/2026'],
      ]),
    );
  });
});

describe('el período de un recibo de vacaciones', () => {
  const opciones = { mostrarAportesPatronales: false };

  it('es el de su goce, no el de los primeros días de la planilla', () => {
    const goce = { primerDia: '2027-01-04', ultimoDia: '2027-01-20', diasHabiles: '15' };
    const linea = lineaDePrueba({ naturaleza: 'vacaciones_gozadas', goce });

    expect(armarBoleta(reciboDePrueba({ lineas: [linea] }), opciones).periodo).toEqual({
      desde: '2027-01-04',
      hasta: '2027-01-20',
    });
    expect(armarBoleta(reciboDePrueba({ lineas: [sueldo()] }), opciones).periodo).toBeUndefined();
  });
});
