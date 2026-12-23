import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { dinero, formatearCeldaDeCartera, sinFilas } from './tabla-de-cartera';
import { tablaDeSaldosAFavor } from './tabla-a-favor';
import { tablaDeAnticipos } from './tabla-de-anticipos';
import { tablaDeAntiguedad, tablaDeSaldosPorCliente } from './tablas-al-corte';
import { tablaDeCobrosRealizados } from './tabla-de-cobros';
import { tablaDeEstadoDeCuenta } from './tablas-del-periodo';

const cliente = { clienteId: 'c1', clienteNombre: 'Ana', nit: null };

const encabezado = { filtros: 'Cliente: todos', notas: [] };
const sinDeMas = { documentos: 0, monto: '0.00' };

const antiguedad = (prescrito: string) =>
  tablaDeAntiguedad({
    ...encabezado,
    cobradoDeMas: sinDeMas,
    corte: '2026-12-22',
    excluido: { porCobrar: '10.00', aFavor: '0.00' },
    avisoDePrescripcion: 'Podría estar prescrita.',
    tramos: ['Sin vencer', '1 a 30 días'],
    filas: [
      {
        ...cliente,
        clase: 'formal',
        porTramo: ['1.00', '2.00'],
        total: '3.00',
        aFavor: '0.00',
        documentosQuePodrianEstarPrescritos: 0,
        montoQuePodriaEstarPrescrito: '0.00',
      },
    ],
    totales: { porTramo: ['1.00', '2.00'], total: '3.00', aFavor: '0.00', montoQuePodriaEstarPrescrito: prescrito },
  });

describe('tablas de los reportes de cartera', () => {
  // Los montos y las fechas salen con el formato de la empresa de la sesión.
  beforeEach(() => setActivePinia(createPinia()));

  it('la antigüedad lleva una columna por tramo, fila de total y avisa lo excluido', () => {
    const tabla = antiguedad('0.00');
    expect(tabla.columnas.map(({ titulo }) => titulo)).toEqual([
      'Cliente',
      'Clase',
      'Sin vencer',
      '1 a 30 días',
      'Total',
      'A favor',
    ]);
    expect(tabla.secciones[0]!.filas.at(-1)!.esTotal).toBe(true);
    expect(tabla.avisos).toHaveLength(1);
  });

  it('el aviso de prescripción solo sale cuando hay algo que podría estar prescrito', () => {
    const tabla = antiguedad('3.00');
    expect(tabla.avisos).toContain('Podría estar prescrita.');
    expect(tabla.columnas.at(-1)!.titulo).toBe('Podría estar prescrito');
  });

  it('los saldos separan deudores de acreedores y sin filas quedan vacíos', () => {
    const totales = {
      porCobrar: '0.00',
      vencido: '0.00',
      aFavor: '5.00',
      neto: '-5.00',
      deudores: '0.00',
      acreedores: '5.00',
      deSaldosIniciales: '0.00',
    };
    const fila = { porCobrar: '0.00', vencido: '0.00', aFavor: '5.00', neto: '-5.00' };
    const base = { ...encabezado, cobradoDeMas: sinDeMas, corte: '2026-12-22', excluido: null, totales };
    const tabla = tablaDeSaldosPorCliente({
      ...base,
      filas: [{ ...cliente, ...fila, clase: 'control', posicion: 'acreedor' }],
    });
    expect(tabla.secciones.map(({ titulo }) => titulo)).toEqual(['Acreedores (la empresa les debe)']);
    expect(sinFilas(tablaDeSaldosPorCliente({ ...base, filas: [] }))).toBe(true);
  });

  it('el estado de cuenta empieza en el saldo anterior y termina en el final', () => {
    const tabla = tablaDeEstadoDeCuenta({
      cliente,
      desde: '2026-12-01',
      hasta: '2026-12-22',
      saldoAnterior: '10.00',
      cargos: '0.00',
      abonos: '15.00',
      ...encabezado,
      saldoFinal: '-5.00',
      saldoPorClase: { formal: '-5.00', control: '0.00' },
      excluido: null,
      lineas: [
        {
          fecha: '2026-12-02',
          concepto: 'cobro',
          documento: '7',
          clase: 'formal',
          esAnulacion: true,
          cargo: '0.00',
          abono: '15.00',
          saldo: '-5.00',
        },
      ],
    });
    const filas = tabla.secciones[0]!.filas.map(({ celdas }) => celdas.concepto);
    expect(filas).toEqual(['Saldo anterior', 'Anulación de: Cobro', 'Saldo final']);
    expect(tabla.secciones[0]!.filas[1]!.celdas.cargo).toBeNull();
    expect(tabla.avisos).toEqual(['El saldo es negativo: está a favor del cliente.']);
    expect(tabla.lineas.at(-1)).toBe('Cliente: todos');
    expect(tabla.resumenes[0]!.cifras.map(({ etiqueta }) => etiqueta)).toEqual(['Formal', 'Control']);
  });

  it('con un filtro que no deja nada fuera avisa igual, con cero', () => {
    const vacio = { saldoAnterior: '0.00', saldoFinal: '0.00', cargos: '0.00', abonos: '0.00', lineas: [] };
    const estado = { cliente, desde: '2026-12-01', hasta: '2026-12-22', ...encabezado, ...vacio };
    const tabla = tablaDeEstadoDeCuenta({ ...estado, saldoPorClase: null, excluido: '0.00' });
    expect(tabla.avisos).toEqual([expect.stringMatching(/^Fuera de los filtros: Q\s?0\.00 de saldo final/)]);
  });

  it('los cobros ponen aparte los anulados y totalizan por medio', () => {
    const cobro = {
      ...cliente,
      id: 'r1',
      fecha: '2026-12-02',
      numero: '7',
      clase: 'formal' as const,
      forma: 'tarjeta',
      medio: null,
      cuentaBancaria: null,
      monto: '10.00',
      deLaClase: '10.00',
      retenido: '0.00',
      aplicadoFormal: '10.00',
      aplicadoControl: '0.00',
      devuelto: '0.00',
      fechaDeBaja: '2026-12-03',
      estado: 'anulado' as const,
      motivoDeBaja: 'error',
    };
    const porMedio = [{ concepto: null, monto: '10.00' }];
    const tabla = tablaDeCobrosRealizados({
      desde: '2026-12-01',
      hasta: '2026-12-22',
      cobros: [],
      anulados: [cobro],
      apertura: null,
      ...encabezado,
      clase: 'todas',
      excluido: null,
      totales: {
        cobrado: '0.00',
        retenido: '0.00',
        aplicadoFormal: '0.00',
        aplicadoControl: '0.00',
        devuelto: '0.00',
        saldoAFavorFormal: '0.00',
        saldoAFavorControl: '0.00',
        porForma: [],
        porMedio,
        porCuentaBancaria: [],
      },
    });
    expect(tabla.secciones.map(({ titulo }) => titulo)).toEqual(['Anulados y rechazados en el período']);
    expect(tabla.secciones[0]!.filas[0]!.celdas).toMatchObject({ forma: 'Tarjeta', medio: null });
    expect(tabla.secciones[0]!.filas[0]!.celdas.baja).toMatch(/^Anulado el .*: error$/);
    expect(tabla.resumenes).toHaveLength(1);
    expect(tabla.resumenes[0]!.cifras[0]!.etiqueta).toBe('Sin dinero');
  });

  it('la cuenta de apertura va aparte, con su cifra, y no suma con lo cobrado', () => {
    const fila = {
      ...cliente,
      id: 'r2',
      fecha: '2026-01-15',
      numero: '8',
      documentos: 'V-1',
      clase: 'formal' as const,
      monto: '11200.00',
      motivo: 'Cobrado antes',
      registradoPor: 'Ana',
      estado: 'anulado' as const,
      fechaDeBaja: '2026-01-20',
      motivoDeBaja: 'No era',
      suma: false,
    };
    const tabla = tablaDeCobrosRealizados({
      ...{ desde: '2026-01-01', hasta: '2026-01-31', clase: 'control', excluido: null, cobros: [], anulados: [] },
      ...encabezado,
      totales: {
        ...{ cobrado: '0.00', retenido: '0.00', aplicadoFormal: '0.00', aplicadoControl: '0.00', devuelto: '0.00' },
        ...{ saldoAFavorFormal: '0.00', saldoAFavorControl: '0.00' },
        ...{ porForma: [], porMedio: [], porCuentaBancaria: [] },
      },
      apertura: { filas: [fila], total: '0.00', enOtraClase: '11200.00', notas: ['No es dinero recibido.'] },
    });
    expect(tabla.secciones).toEqual([]);
    expect(tabla.aparte!.titulo).toMatch(/^Dado por cobrado con la cuenta de apertura \(sin dinero\): Q\s?0\.00$/);
    expect(tabla.aparte!.notas).toEqual([
      expect.stringMatching(/^En la otra clase quedaron Q\s?11,200\.00/),
      'No es dinero recibido.',
    ]);
    expect(tabla.aparte!.filas[0]!.celdas.estado).toMatch(/\(no suma\)$/);
  });

  it('los saldos a favor avisan lo cobrado de más, con su detalle y lo que dejan fuera', () => {
    const tabla = tablaDeSaldosAFavor({
      ...encabezado,
      corte: '2026-02-28',
      excluido: { aFavor: '0.00' },
      cobradoDeMas: { documentos: 1, monto: '100.00' },
      detalleDeMas: [
        {
          ...cliente,
          tipo: 'factura',
          documento: 'A-1',
          monto: '100.00',
          cobrosAnulados: [{ numero: '12', fechaDeBaja: '2026-03-03' }],
        },
      ],
      filas: [
        {
          ...cliente,
          clase: 'formal',
          origen: 'pago_de_mas',
          documento: '9',
          fecha: '2026-02-01',
          dias: 27,
          monto: '-1.00',
          porRevisar: true,
        },
      ],
      totales: { formal: '-1.00', control: '0.00', total: '-1.00' },
    });
    expect(tabla.avisos).toHaveLength(3);
    expect(tabla.avisos[0]).toMatch(/^Fuera de los filtros: .*a favor/);
    expect(tabla.avisos[1]).toContain('no es dinero por devolver');
    expect(tabla.avisos[2]).toContain('la factura A-1');
    expect(tabla.avisos[2]).toContain('el recibo 12');
    expect(tabla.secciones[0]!.filas[0]!.celdas.origen).toBe('Pago de más (Por revisar)');
    expect(tabla.totales.map(({ etiqueta }) => etiqueta)).toEqual(['A favor de clientes', 'Formales', 'De control']);
  });

  it('los anticipos toman el título de la empresa y cuentan los que aún no llegan', () => {
    const tabla = tablaDeAnticipos({
      ...encabezado,
      titulo: 'Anticipos por liquidar',
      hoy: '2026-03-01',
      filas: [],
      total: '0.00',
      porLlegar: { anticipos: 2, monto: '50.00' },
    });
    expect(tabla.titulo).toBe('Anticipos por liquidar');
    expect(tabla.avisos[0]).toMatch(/^Además hay 2 anticipos/);
  });

  it('una celda vacía es un guion, salvo en los totales', () => {
    expect(formatearCeldaDeCartera(null, dinero('a', 'A'))).toBe('—');
    expect(formatearCeldaDeCartera(null, dinero('a', 'A'), true)).toBe('');
  });
});
