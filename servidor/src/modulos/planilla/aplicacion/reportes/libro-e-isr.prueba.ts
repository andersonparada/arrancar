import { describe, expect, it } from 'vitest';
import { armarReporte } from './armar-reporte.js';
import { completarElLibro, libroDeSalarios } from './libro-de-salarios.js';
import { isrRetenidoPorMes, lecturaDelIsr } from './reporte-de-isr.js';

const EMPRESA = { nombre: 'Finca de prueba', nit: '1234567-8' };
const FILTRO = { desde: '2026-01-01', hasta: '2026-12-31' };

const filaDeRecibo = (cambios: Record<string, string | number | null> = {}) => ({
  correlativo: 1,
  trabajador: 'Ana López',
  dpi: '2999999990101',
  nit: '123456-7',
  edad: 30,
  afiliacion: '987',
  tipoDePago: 'sueldo',
  jornada: 'diurna',
  horasSemanales: null,
  diasLaborados: '5.00',
  diasPagados: '6.00',
  horasExtraordinarias: '3.50',
  ordinario: '1000.00',
  extraordinario: '50.00',
  septimosYAsuetos: '200.00',
  vacaciones: '0.00',
  bonificacionIncentivo: '250.00',
  aguinaldo: '300.00',
  bono14: '400.00',
  indemnizacion: '0.00',
  igssLaboral: '48.30',
  isr: '25.00',
  descuentosJudiciales: '100.00',
  anticiposYPrestamos: '60.00',
  devengado: '2300.00',
  descuentos: '260.00',
  neto: '2040.00',
  ...cambios,
});

describe('libro de salarios (equivalente)', () => {
  it('los días de cuadrilla cuentan por lo trabajado, no por lo que la lluvia obligó a pagar', () => {
    const { filas } = completarElLibro([
      filaDeRecibo({ tipoDePago: 'jornal', diasLaborados: '2.00', diasContados: '2', diasDeLasPartes: '1.5' }),
      filaDeRecibo({ tipoDePago: 'jornal', diasLaborados: '0.63', diasContados: '0.625', diasDeLasPartes: '0.625' }),
      filaDeRecibo({ tipoDePago: 'jornal', diasLaborados: '3.00', diasContados: '1', diasDeLasPartes: '0.5' }),
    ]);

    expect(filas.map((fila) => [fila['diasLaborados'], fila['horasOrdinarias']])).toEqual([
      ['1.50', '12.00'],
      ['0.63', '5.00'],
      ['2.50', '20.00'],
    ]);
  });

  it('a destajo las horas salen solo si todos sus días traen su parte', () => {
    const destajo = { tipoDePago: 'destajo', diasLaborados: '1.00', diasContados: '1', diasDeLasPartes: '1' };
    const { filas } = completarElLibro([
      filaDeRecibo({ ...destajo, horasConocidas: 1 }),
      filaDeRecibo({ ...destajo, horasConocidas: 0 }),
    ]);

    expect(filas.map((fila) => [fila['horasOrdinarias'], fila['horasExtraordinarias']])).toEqual([
      ['8.00', '3.50'],
      [null, null],
    ]);
  });

  it('la bonificación incentivo, el aguinaldo, el Bono 14 y el IGSS van en columnas separadas, y lo agrupado cuadra', () => {
    const { filas } = completarElLibro([filaDeRecibo()]);

    expect(filas[0]).toMatchObject({
      bonificacionIncentivo: '250.00',
      aguinaldo: '300.00',
      bono14: '400.00',
      igssLaboral: '48.30',
      otrasBonificaciones: '100.00',
      otrosDescuentos: '26.70',
      total: '2300.00',
      totalDescuentos: '260.00',
      liquido: '2040.00',
      firma: '',
    });
  });

  it('«Días trabajados» son los laborados y «Días pagados» van en una columna aparte', () => {
    const claves = libroDeSalarios.columnas.map(({ clave, titulo }) => [clave, titulo]);

    expect(claves).toContainEqual(['diasLaborados', 'Días trabajados']);
    expect(claves).toContainEqual(['diasPagados', 'Días pagados']);
  });

  it('las horas ordinarias salen de los días trabajados y la jornada; en el destajo quedan vacías', () => {
    const { filas } = completarElLibro([filaDeRecibo(), filaDeRecibo({ tipoDePago: 'destajo' })]);

    expect(filas[0]).toMatchObject({ horasOrdinarias: '40.00', horasExtraordinarias: '3.50' });
    expect(filas[1]).toMatchObject({ horasOrdinarias: null, horasExtraordinarias: null });
  });

  it('avisa, sin bloquear, de los datos de la persona que faltan', () => {
    const { notas } = completarElLibro([filaDeRecibo({ edad: null, afiliacion: null })]);

    expect(notas?.[0]).toMatch(/edad.*afiliación|fecha de nacimiento.*afiliación/);
    expect(completarElLibro([filaDeRecibo()]).notas).toEqual([]);
  });

  it('el reintegro va en su columna: no cambia los ingresos y el líquido sigue siendo el neto', () => {
    const [sin] = completarElLibro([filaDeRecibo()]).filas;
    const base = filaDeRecibo();
    const con = completarElLibro([
      filaDeRecibo({
        reintegro: '300.00',
        devengado: (Number(base.devengado) + 300).toFixed(2),
        neto: (Number(base.neto) + 300).toFixed(2),
      }),
    ]).filas[0]!;

    expect(con).toMatchObject({ total: sin!['total'], otrasBonificaciones: sin!['otrasBonificaciones'] });
    expect(con['reintegro']).toBe('300.00');
    expect(Number(con['liquido'])).toBeCloseTo(
      Number(con['total']) - Number(con['totalDescuentos']) + Number(con['reintegro']),
    );
    expect(con['liquido']).toBe((Number(base.neto) + 300).toFixed(2));
  });

  it('lleva la nota fija del MINTRAB y suma el líquido', () => {
    const reporte = armarReporte({
      definicion: libroDeSalarios,
      lectura: completarElLibro([filaDeRecibo(), filaDeRecibo()]),
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: true,
    });

    expect(reporte.notas.join(' ')).toContain('no sustituye el libro autorizado por el MINTRAB');
    expect(reporte.totales).toMatchObject({ liquido: '4080.00', bono14: '800.00' });
  });
});

describe('ISR retenido por mes', () => {
  const sinPagar = { recibos: 0, monto: '0.00' };
  const meses = [
    {
      mes: '2026-03-01',
      recibos: 2,
      retenido: '100.00',
      devoluciones: '-30.00',
      pagado: '60.00',
      fechaDePago: '2026-04-10',
    },
  ];
  const armar = (lectura: ReturnType<typeof lecturaDelIsr>) =>
    armarReporte({ definicion: isrRetenidoPorMes, lectura, empresa: EMPRESA, filtro: FILTRO, verMontos: true });

  it('con toda la empresa separa lo retenido, las devoluciones y el neto, y muestra lo pagado y la diferencia', () => {
    const reporte = armar(lecturaDelIsr({ meses, parcial: false, descuadre: false, sinPagar }));

    expect(reporte.filas[0]).toMatchObject({
      retenido: '100.00',
      devoluciones: '-30.00',
      neto: '70.00',
      pagado: '60.00',
      diferencia: '10.00',
    });
    expect(reporte.totales).toMatchObject({ neto: '70.00', devoluciones: '-30.00' });
    expect(reporte.notas.join(' ')).not.toContain('Parcial');
  });

  it('con una parte de la empresa lleva la nota de parcial y no muestra lo pagado ni la diferencia', () => {
    const reporte = armar(lecturaDelIsr({ meses, parcial: true, descuadre: false, sinPagar }));

    expect(reporte.columnas.map((c) => c.clave)).not.toEqual(expect.arrayContaining(['pagado']));
    expect(reporte.columnas.map((c) => c.clave)).not.toContain('diferencia');
    expect(reporte.notas.join(' ')).toContain('Parcial: no use este total para declarar');
    expect(reporte.filas[0]).not.toHaveProperty('pagado');
  });

  it('un descuadre de quien ve la empresa entera se avisa y no oculta nada', () => {
    const reporte = armar(lecturaDelIsr({ meses, parcial: false, descuadre: true, sinPagar }));

    expect(reporte.notas.join(' ')).toContain('Descuadre');
    expect(reporte.filas[0]).toHaveProperty('pagado', '60.00');
  });

  it('los recibos aprobados sin pagar van en una nota que no suma', () => {
    const lectura = lecturaDelIsr({
      meses: [],
      parcial: false,
      descuadre: false,
      sinPagar: { recibos: 3, monto: '75.00' },
    });

    expect(lectura.notas?.[0]).toBe(
      'Hay 3 recibos aprobados con ISR (Q75.00) que todavía no se pagan: se verán en el mes en que se paguen.',
    );
  });
});
