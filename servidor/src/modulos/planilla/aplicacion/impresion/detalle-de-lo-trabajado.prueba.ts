import { describe, expect, it } from 'vitest';
import { renglonesDeLabores } from '../../infraestructura/pdf/detalle-en-la-boleta.js';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { DetalleDeNovedad } from '../dto/impresion.dto.js';
import { armarBoleta } from './boleta-de-pago.js';
import { fechasEnPalabras } from './detalle-de-lo-trabajado.js';

const detalleDe = (cambios: Partial<DetalleDeNovedad> & { novedadId: string }): DetalleDeNovedad => ({
  fecha: '2026-01-12',
  clase: 'unidades',
  labores: ['Corte · por caja'],
  unidad: 'caja',
  causa: null,
  parte: '1.0000',
  pagadaAparte: false,
  ...cambios,
});

const tarea = (id: string, monto: string) =>
  lineaDePrueba({
    id,
    novedadId: id,
    conceptoId: 'destajo',
    nombreDelConcepto: 'Destajo',
    cantidad: '60.00',
    valor: '2.0000',
    monto,
  });

const horaExtra = (id: string, monto: string) => ({
  ...tarea(id, monto),
  conceptoId: 'horas',
  nombreDelConcepto: 'Horas extra',
  naturaleza: 'salario_extraordinario' as const,
  cantidad: '2.00',
});

const complemento = (id: string, fecha: string) =>
  lineaDePrueba({
    id,
    conceptoId: 'complemento',
    nombreDelConcepto: 'Complemento al salario mínimo',
    origen: 'sistema',
    cantidad: null,
    valor: null,
    fecha,
    monto: '39.21',
  });

const boleta = (lineas: ReturnType<typeof tarea>[], detalle: DetalleDeNovedad[]) =>
  armarBoleta(reciboDePrueba({ lineas }), { mostrarAportesPatronales: false, detalle });

describe('el recibo con el detalle de lo trabajado', () => {
  it('junta las líneas de un concepto en una y las detalla por fecha', () => {
    const { ingresos, trabajado } = boleta(
      [tarea('n2', '120.00'), tarea('n1', '120.00')],
      [detalleDe({ novedadId: 'n1' }), detalleDe({ novedadId: 'n2', fecha: '2026-01-14' })],
    );

    expect(ingresos).toEqual([{ descripcion: 'Destajo', detalle: '120 cajas × 2.00', monto: '240.00' }]);
    expect(trabajado?.filas).toEqual([
      {
        fecha: '12/01/2026',
        labores: ['Corte'],
        sePagaPor: 'caja',
        cantidad: '60',
        precio: '2.00',
        importe: '120.00',
      },
      expect.objectContaining({ fecha: '14/01/2026' }),
    ]);
  });

  it('a destajo con recargo dice las cajas y el precio de cada una, no las horas', () => {
    const linea = { ...tarea('r', '390.00'), conceptoId: 'recargo', cantidad: '8.00' };

    const { trabajado } = boleta(
      [linea],
      [detalleDe({ novedadId: 'r', clase: 'horas_en_descanso_o_asueto', labores: [], producido: '40.00' })],
    );

    expect(trabajado?.filas).toEqual([expect.objectContaining({ sePagaPor: 'caja con recargo', cantidad: '40' })]);
  });

  it('suma los días y las horas, y una novedad de varias labores lleva los nombres juntos', () => {
    const dias = { ...tarea('d', '80.00'), conceptoId: 'jornal', cantidad: '0.50' };
    const horas = { ...horaExtra('h', '48.00'), valor: '16.0000' };

    const { ingresos, trabajado } = boleta(
      [dias, horas],
      [
        detalleDe({ novedadId: 'd', clase: 'dias', labores: ['Ensarte · por día', 'Limpia · por día'] }),
        detalleDe({ novedadId: 'h', clase: 'horas', labores: [], unidad: null }),
      ],
    );

    expect(ingresos.map(({ detalle }) => detalle)).toEqual(['0.50 días', '2 horas extra × 24.00']);
    expect(trabajado?.filas.map((fila) => [fila.labores, fila.sePagaPor])).toEqual([
      [['Ensarte', 'Limpia'], 'día'],
      [[], 'hora extra'],
    ]);
  });

  it('el precio de la hora extra lleva el recargo, también si la base sale del salario', () => {
    const { trabajado } = boleta(
      [
        { ...horaExtra('a', '48.00'), valor: '16.0000' },
        { ...horaExtra('b', '48.75'), valor: null },
      ],
      ['a', 'b'].map((novedadId) => detalleDe({ novedadId, clase: 'horas', labores: [], unidad: null })),
    );

    expect(trabajado?.filas.map(({ cantidad, precio, importe }) => [cantidad, precio, importe])).toEqual([
      ['2', '24.00', '48.00'],
      ['2', '24.3750', '48.75'],
    ]);
    expect(trabajado?.notas).toEqual(['El precio de la hora extra ya incluye su recargo.']);
  });

  it('una hora que no es extraordinaria no se llama extra y dice su concepto', () => {
    const nocturna = {
      ...horaExtra('n', '32.00'),
      nombreDelConcepto: 'Hora nocturna',
      naturaleza: 'salario_ordinario' as const,
      valor: '16.0000',
    };

    const { trabajado } = boleta(
      [nocturna],
      [detalleDe({ novedadId: 'n', clase: 'horas', labores: [], unidad: null })],
    );

    expect(trabajado?.filas[0]).toMatchObject({ labores: ['Hora nocturna'], sePagaPor: 'hora', precio: '16.00' });
    expect(trabajado?.notas).toEqual([]);
  });

  it('los complementos salen en una línea con sus días', () => {
    const { ingresos } = boleta([complemento('c2', '2026-01-14'), complemento('c1', '2026-01-12')], []);

    expect(ingresos).toEqual([
      { descripcion: 'Complemento al salario mínimo', detalle: '', monto: '78.42', nota: '(12 y 14 de enero)' },
    ]);
  });

  it('lo que la oficina pagó aparte va en su renglón, sin labor, y su línea no se junta', () => {
    const aparte = {
      ...tarea('a', '195.00'),
      conceptoId: 'bono',
      nombreDelConcepto: 'Bono',
      cantidad: null,
      valor: null,
    };

    const { ingresos, trabajado } = boleta(
      [aparte],
      [detalleDe({ novedadId: 'a', clase: 'monto', labores: [], pagadaAparte: true })],
    );

    expect(ingresos).toEqual([{ descripcion: 'Bono', detalle: '', monto: '195.00' }]);
    expect(trabajado?.filas[0]).toMatchObject({ labores: ['Se pagó aparte'], sePagaPor: '', precio: '' });
  });

  it('dice el día que cortaron la lluvia o la empresa, una vez, y no el que se acordó', () => {
    const cortado = { causa: 'empresa' as const, parte: '0.2500', fecha: '2026-01-13' };

    const { trabajado } = boleta(
      [tarea('n1', '1.00'), tarea('n2', '1.00'), tarea('n3', '1.00')],
      [
        detalleDe({ novedadId: 'n1', ...cortado }),
        detalleDe({ novedadId: 'n2', ...cortado }),
        detalleDe({ novedadId: 'n3', causa: 'acordado', parte: '0.5000' }),
      ],
    );

    expect(trabajado?.notas).toEqual(['13/01/2026: Día incompleto pagado completo porque la empresa cortó el día.']);
  });

  it('sin detalle, como la constancia, las líneas salen una por una', () => {
    const sinDetalle = armarBoleta(reciboDePrueba({ lineas: [tarea('n1', '1.00'), tarea('n2', '1.00')] }), {
      mostrarAportesPatronales: false,
    });

    expect(sinDetalle.ingresos).toHaveLength(2);
    expect(sinDetalle.trabajado).toBeUndefined();
  });

  it('escribe las fechas de dos meses y sigue abajo los nombres que no caben', () => {
    expect(fechasEnPalabras(['2027-01-02', '2026-12-30', '2026-12-31'])).toBe('30 y 31 de diciembre y 2 de enero');
    expect(renglonesDeLabores(['Corte', 'Limpia', 'Ensarte'], 16)).toEqual(['Corte, Limpia y', 'Ensarte']);
  });

  it('en el día corto dice que cuenta completo, o cuántas de sus horas trabajó', () => {
    const corto = (novedadId: string, cambios: Partial<DetalleDeNovedad>) =>
      detalleDe({ novedadId, horasDelDiaCorto: '4.00', ...cambios });
    const { trabajado } = boleta(
      [tarea('a', '1.00'), tarea('b', '1.00')],
      [
        corto('a', { fecha: '2026-01-10', causa: 'horario_normal' }),
        corto('b', { fecha: '2026-01-17', causa: 'acordado', parte: '0.7500' }),
      ],
    );

    expect(trabajado?.notas).toEqual(
      expect.arrayContaining([
        '10/01/2026: Jornada normal de 4 horas: cuenta el día completo.',
        '17/01/2026: Trabajó 3 de las 4 horas de ese día.',
      ]),
    );
  });

  it('el día que completa las horas del sábado no se lee como otra labor', () => {
    const riego = (novedadId: string, clase: DetalleDeNovedad['clase']) =>
      detalleDe({ novedadId, clase, labores: ['Riego · por hora'], fecha: '2026-01-10', causa: 'horario_normal' });
    const { trabajado } = boleta(
      [tarea('h', '72.00'), tarea('d', '72.00')],
      [riego('h', 'horas_ordinarias'), riego('d', 'dias')],
    );

    expect(trabajado?.filas.map(({ labores, sePagaPor }) => [labores, sePagaPor])).toEqual([
      [['Riego'], 'hora'],
      [['Sábado de jornada completa'], 'día'],
    ]);
  });
});

describe('el día de horas que no se deja multiplicar', () => {
  const jornal = lineaDePrueba({ id: 'd', novedadId: 'd', cantidad: '0.33', valor: '128.0000', monto: '42.67' });
  const cantidad = (cambios: Partial<DetalleDeNovedad>) =>
    boleta([jornal], [detalleDe({ novedadId: 'd', clase: 'dias', parte: '0.3333', ...cambios })]).trabajado!.filas[0]!
      .cantidad;

  it('se dice en horas si ese día tenía horario corto, y si no, «Parte del día»', () => {
    expect(cantidad({ horasDelDiaCorto: '6.00' })).toBe('2 de 6 horas');
    expect(cantidad({})).toBe('Parte del día');
  });
});
