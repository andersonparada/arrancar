import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ResultadosDeReportes } from '../../servicios/reportes.api';
import { esNegativa, esNumerica, textoDeCelda } from './celdas-de-reportes';
import { estaVacio, tablaDe } from './tablas-de-reportes';

const grupo = { conConstancia: '10.00', sinConstancia: '5.00', total: '15.00' };

const retenciones: ResultadosDeReportes['retenciones-recibidas'] = {
  desde: '2026-01',
  hasta: '2026-01',
  filas: [
    {
      periodoDeAplicacion: '2026-01-01',
      cliente: 'Cliente A',
      nitDelCliente: '1234567',
      impuesto: 'iva',
      origen: 'factura_especial',
      nombreDeLaRegla: 'Regla',
      documento: 'FACT A-1',
      fechaDelDocumento: '2026-11-10',
      constancia: null,
      fechaDeLaConstancia: null,
      estado: 'descontada_sin_constancia',
      base: '100.00',
      monto: '15.00',
    },
  ],
  total: { base: '100.00', monto: '15.00', grupos: { iva: grupo, isr: grupo, facturaEspecial: grupo } },
};

describe('tablas de reportes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('la retención de factura especial se rotula aparte del IVA y el estado va en palabras', () => {
    const tabla = tablaDe('retenciones-recibidas', retenciones);
    expect(tabla.filas[0]).toMatchObject({ impuesto: 'Factura especial', estado: 'Descontada sin constancia' });
    expect(tabla.resumen).toHaveLength(6);
    expect(tabla.total).toMatchObject({ monto: '15.00' });
  });

  it('el reporte sin constancia reparte los cuatro tramos en columnas', () => {
    const tabla = tablaDe('retenciones-sin-constancia', {
      corte: '2026-02-01',
      tramos: ['0 a 30 días', '31 a 60 días', '61 a 90 días', 'Más de 90 días'],
      clientes: [
        {
          clienteId: 'c1',
          cliente: 'Cliente A',
          nitDelCliente: null,
          cantidad: 2,
          total: '30.00',
          porTramo: ['10.00', '0.00', '0.00', '20.00'],
          masAntiguaDesde: '2025-10-01',
          diasDeLaMasAntigua: 123,
        },
      ],
      total: '30.00',
      cantidad: 2,
    });
    expect(tabla.columnas.map((c) => c.titulo)).toContain('Más de 90 días');
    expect(tabla.filas[0]).toMatchObject({ tramo0: '10.00', tramo3: '20.00' });
  });

  it('un reporte sin filas está vacío, pero el del año siempre se muestra', () => {
    const vacio: ResultadosDeReportes['ventas-por-concepto'] = {
      desde: '2026-01',
      hasta: '2026-01',
      filas: [],
      total: { lineas: 0, base: '0.00', iva: '0.00', total: '0.00' },
    };
    expect(estaVacio('ventas-por-concepto', vacio)).toBe(true);
    expect(
      estaVacio('ventas-del-anio-del-pequeno-contribuyente', {
        anio: 2026,
        limite: null,
        ventasDelAnio: '0.00',
        meses: [],
      }),
    ).toBe(false);
  });

  it('el año sin límite configurado lo dice en vez de mostrar un monto', () => {
    const tabla = tablaDe('ventas-del-anio-del-pequeno-contribuyente', {
      anio: 2026,
      limite: null,
      ventasDelAnio: '0.00',
      meses: [],
    });
    expect(tabla.resumen[1]?.valor).toContain('Sin límite');
  });

  it('el documento de un activo fijo une la serie y el número', () => {
    const tabla = tablaDe('ventas-de-activos-fijos', {
      desde: '2026-01',
      hasta: '2026-01',
      filas: [
        {
          documentoId: 'd1',
          fecha: '2026-01-10',
          tipoDte: 'FACT',
          serie: 'A',
          numero: '5',
          nit: 'CF',
          cliente: 'Consumidor final',
          descripcion: null,
          base: '1.00',
          iva: '0.12',
          total: '1.12',
          procesadoEnDestino: false,
        },
      ],
      total: { base: '1.00', iva: '0.12', total: '1.12' },
    });
    expect(tabla.filas[0]).toMatchObject({ documento: 'A-5', destino: 'No' });
  });

  it('las celdas vacías se ven como guion y solo el dinero negativo va en rojo', () => {
    expect(textoDeCelda('texto', null)).toBe('—');
    expect(textoDeCelda('porcentaje', '12.34')).toBe('12.34 %');
    expect(textoDeCelda('entero', 3)).toBe('3');
    expect(esNegativa('dinero', '-5.00')).toBe(true);
    expect(esNegativa('dinero', '-0.00')).toBe(false);
    expect(esNegativa('texto', '-5')).toBe(false);
    expect(esNumerica('dinero')).toBe(true);
    expect(esNumerica('mes')).toBe(false);
  });
});
