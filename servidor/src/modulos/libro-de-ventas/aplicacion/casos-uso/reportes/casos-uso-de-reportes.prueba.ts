import { describe, expect, it } from 'vitest';
import {
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { HojaSimple } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import type { RetencionDelReporte, RetencionSinConstancia } from '../../../dominio/reportes/filas-de-reportes.js';
import { ParametroDeReporteInvalido } from '../../../dominio/reportes/rango-de-periodos.js';
import type {
  ConsultasDeReportesDeRetenciones,
  ConsultasDeReportesDeVentas,
} from '../../puertos/puertos-de-reportes.js';
import { ConsultarReporte, ExportarReporte, type DependenciasDeReportes } from './consultar-reporte.js';
import { debitoFiscal } from './debito-fiscal.js';
import { retencionesRecibidas } from './retenciones-recibidas.js';
import { retencionesSinConstancia } from './retenciones-sin-constancia.js';
import { ventasDelAnioDelPequenoContribuyente } from './ventas-del-anio-del-pequeno-contribuyente.js';

const operador = operadorDePrueba();

const sinVentas: ConsultasDeReportesDeVentas = {
  debitoPorMes: async () => [],
  ventasPorCliente: async () => [],
  ventasPorConcepto: async () => [],
  ventasDeActivosFijos: async () => [],
  ventasDelAnioPorMes: async () => new Map([['2026-02-01', 90_000_00]]),
};

function dependencias(cambios: Partial<DependenciasDeReportes> = {}): DependenciasDeReportes {
  const retenciones: ConsultasDeReportesDeRetenciones = {
    retencionesAplicadas: async () => [],
    descontadasSinConstancia: async () => [],
  };
  return {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    reloj: new RelojFijo('2026-11-29'),
    ventas: sinVentas,
    retenciones,
    limites: { porAnio: async () => ({ '2025': 100_000 }) },
    ...cambios,
  };
}

const excel = () => {
  const hojas: HojaSimple[][] = [];
  return {
    hojas,
    escribirVarias: async (escritas: HojaSimple[]) => {
      hojas.push(escritas);
      return Buffer.from('xlsx');
    },
  };
};

describe('consultar un reporte', () => {
  it('el débito fiscal trae un renglón por mes del rango, también los sin ventas', async () => {
    const respuesta = await new ConsultarReporte(dependencias(), debitoFiscal).ejecutar(operador, {
      desde: '2026-01',
      hasta: '2026-03',
    });

    expect(respuesta).toMatchObject({ desde: '2026-01', hasta: '2026-03', total: { debitoFiscal: '0.00' } });
    expect(respuesta.meses.map((m) => m.periodo)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01']);
  });

  it('un rango que falta o pasa de 24 meses se rechaza antes de consultar', async () => {
    const consultar = new ConsultarReporte(dependencias(), debitoFiscal);

    await expect(consultar.ejecutar(operador, { desde: '2026-01' })).rejects.toBeInstanceOf(ParametroDeReporteInvalido);
    await expect(consultar.ejecutar(operador, { desde: '2020-01', hasta: '2026-01' })).rejects.toThrow('24 meses');
  });

  it('las retenciones sin constancia cuentan los días desde hoy si no se pide un corte', async () => {
    const descontadas: RetencionSinConstancia[] = [
      { clienteId: 'c1', cliente: 'Cliente 1', nitDelCliente: '1', descontadaEn: '2026-08-01', monto: 25_000 },
    ];
    const retenciones = { retencionesAplicadas: async () => [], descontadasSinConstancia: async () => descontadas };

    const respuesta = await new ConsultarReporte(dependencias({ retenciones }), retencionesSinConstancia).ejecutar(
      operador,
      {},
    );

    expect(respuesta).toMatchObject({ corte: '2026-11-29', total: '250.00', cantidad: 1 });
    expect(respuesta.clientes[0]).toMatchObject({
      diasDeLaMasAntigua: 120,
      porTramo: ['0.00', '0.00', '0.00', '250.00'],
    });
  });

  it('las retenciones recibidas separan lo que tiene constancia de lo que no', async () => {
    const fila = (estado: RetencionDelReporte['estado'], monto: number): RetencionDelReporte => ({
      periodoDeAplicacion: '2026-10-01',
      clienteId: 'c1',
      cliente: 'Cliente 1',
      nitDelCliente: null,
      regla: 'iva_otro_agente',
      impuesto: 'iva',
      origen: 'manual',
      documento: 'A-1',
      fechaDelDocumento: '2026-10-05',
      constancia: estado === 'con_constancia' ? 'C-1' : null,
      fechaDeLaConstancia: estado === 'con_constancia' ? '2026-10-20' : null,
      estado,
      base: monto * 10,
      monto,
    });
    const filas = [fila('con_constancia', 18_000), fila('esperada', 6_000)];
    const retenciones = { retencionesAplicadas: async () => filas, descontadasSinConstancia: async () => [] };

    const respuesta = await new ConsultarReporte(dependencias({ retenciones }), retencionesRecibidas).ejecutar(
      operador,
      { desde: '2026-10', hasta: '2026-10' },
    );

    expect(respuesta.total.base).toBe('2400.00');
    expect(respuesta.total.grupos.iva).toEqual({ conConstancia: '180.00', sinConstancia: '60.00', total: '240.00' });
    expect(respuesta.filas[0]).toMatchObject({ nombreDeLaRegla: 'IVA otro agente', monto: '180.00' });
  });

  it('las retenciones recibidas separan IVA, ISR y factura especial: el IVA con constancia es el crédito del libro', async () => {
    const base = {
      periodoDeAplicacion: '2026-01-01',
      clienteId: 'c1',
      cliente: 'C',
      nitDelCliente: null,
      regla: 'iva_otro_agente' as const,
      documento: null,
      fechaDelDocumento: '2026-01-05',
      constancia: 'K-1',
      fechaDeLaConstancia: '2026-01-20',
      estado: 'con_constancia' as const,
      base: 1,
      origen: 'manual',
    };
    const filas: RetencionDelReporte[] = [
      { ...base, impuesto: 'iva', monto: 15_000 },
      { ...base, impuesto: 'isr', monto: 5_000 },
      { ...base, impuesto: 'iva', origen: 'factura_especial', monto: 12_000 },
    ];
    const retenciones = { retencionesAplicadas: async () => filas, descontadasSinConstancia: async () => [] };

    const respuesta = await new ConsultarReporte(dependencias({ retenciones }), retencionesRecibidas).ejecutar(
      operador,
      { desde: '2026-01', hasta: '2026-01' },
    );

    expect(respuesta.total.grupos.iva.conConstancia).toBe('150.00');
    expect(respuesta.total.grupos.isr.conConstancia).toBe('50.00');
    expect(respuesta.total.grupos.facturaEspecial.conConstancia).toBe('120.00');
    expect(respuesta.total.monto).toBe('320.00');

    const libro = excel();
    await new ExportarReporte({ ...dependencias({ retenciones }), excel: libro }, retencionesRecibidas).ejecutar(
      operador,
      { desde: '2026-01', hasta: '2026-01' },
    );
    const hoja = libro.hojas[0]![0]!;
    expect(hoja.encabezados.slice(5)).toEqual([
      'Documento',
      'Fecha del documento',
      'Estado',
      'Constancia',
      'Fecha de la constancia',
      'Base',
      'Retenido',
    ]);
    // Las filas de totales dejan el monto bajo «Retenido».
    for (const fila of hoja.filas) expect(fila).toHaveLength(hoja.encabezados.length);
  });

  it('las ventas del año usan el límite del año anterior más cercano y avisan al pasar el 80 %', async () => {
    const consultar = new ConsultarReporte(dependencias(), ventasDelAnioDelPequenoContribuyente);

    const respuesta = await consultar.ejecutar(operador, {});

    expect(respuesta).toMatchObject({ anio: 2026, limite: '100000.00', ventasDelAnio: '90000.00' });
    expect(respuesta.meses[1]).toMatchObject({ porcentajeDelLimite: '90.00' });
    expect(respuesta.meses[1]!.aviso).toContain('80 %');
  });
});

describe('exportar un reporte', () => {
  it('escribe una hoja con el total al final y nombra el archivo con los parámetros', async () => {
    const libro = excel();

    const { nombre, contenido } = await new ExportarReporte({ ...dependencias(), excel: libro }, debitoFiscal).ejecutar(
      operador,
      { desde: '2026-01', hasta: '2026-02' },
    );

    expect(nombre).toBe('debito-fiscal-2026-01-a-2026-02.xlsx');
    expect(contenido.toString()).toBe('xlsx');
    expect(libro.hojas[0]![0]!.filas.at(-1)![0]).toBe('Total');
    expect(libro.hojas[0]![0]!.filas).toHaveLength(3);
  });
});
