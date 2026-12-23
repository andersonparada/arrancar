import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { dinero, formatearCeldaDeCartera, sinFilas } from './tabla-de-cartera';
import { tablaDeAntiguedad, tablaDeSaldosPorCliente } from './tablas-al-corte';
import { tablaDeCobrosRealizados, tablaDeEstadoDeCuenta } from './tablas-del-periodo';

const cliente = { clienteId: 'c1', clienteNombre: 'Ana', nit: null };

const antiguedad = (prescrito: string) =>
  tablaDeAntiguedad({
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
    const base = { corte: '2026-12-22', excluido: { porCobrar: '0.00', aFavor: '0.00' }, totales };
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
      saldoFinal: '-5.00',
      excluido: '0.00',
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
      excluido: '0.00',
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

  it('una celda vacía es un guion, salvo en los totales', () => {
    expect(formatearCeldaDeCartera(null, dinero('a', 'A'))).toBe('—');
    expect(formatearCeldaDeCartera(null, dinero('a', 'A'), true)).toBe('');
  });
});
