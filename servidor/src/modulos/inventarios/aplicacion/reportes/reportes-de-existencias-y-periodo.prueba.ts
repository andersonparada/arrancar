import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import { ReporteSinAlcanceTotal } from '../../dominio/errores-de-reportes.js';
import {
  cerrarMesEnMemoria,
  escenarioDeReportes,
  VISTA_COMPLETA,
  VISTA_DE_UNA_BODEGA,
  type EscenarioDeReportes,
} from '../../pruebas/dobles-de-reportes.js';
import { ExportarReporte } from './exportar-reporte.js';
import { ReporteDeAjustesYFaltantes } from './reporte-de-ajustes-y-faltantes.js';
import { ReporteDeArticulosPorVencer } from './reporte-de-articulos-por-vencer.js';
import { ReporteDeCuadreDelKardex } from './reporte-de-cuadre-del-kardex.js';
import { ReporteDeExistenciasValuadas } from './reporte-de-existencias-valuadas.js';
import { ReporteDeRotacion } from './reporte-de-rotacion.js';
import type { RenglonValuado } from './puertos-de-reportes.js';

const operador = operadorDePrueba();
let escenario: EscenarioDeReportes;

beforeEach(() => {
  escenario = escenarioDeReportes('2026-09-29');
});

const renglon = (cambios: Partial<RenglonValuado> = {}): RenglonValuado => ({
  articuloCodigo: 'A1',
  articuloNombre: 'Uno',
  tipoDeInventario: 'mercaderia',
  categoriaNombre: 'General',
  bodegaNombre: 'Central',
  enTransito: false,
  cantidad: 10_0000n,
  costoUnitario: 2_500000n,
  valor: 2500n,
  ...cambios,
});

describe('existencias valuadas', () => {
  const casoDeUso = () => new ReporteDeExistenciasValuadas(escenario.dependencias);

  it('al último día de un mes cerrado sale de la foto del cierre', async () => {
    cerrarMesEnMemoria(escenario.cierres, '2026-08-01');
    escenario.lecturas.valuadasAlCierre = [renglon()];

    const reporte = await casoDeUso().ejecutar(operador, { corte: '2026-08-31' }, VISTA_COMPLETA);

    expect(escenario.lecturas.pedidos.alCierre).toEqual(['2026-08-01']);
    expect(reporte.encabezado[1]?.valor).toContain('cierre de 2026-08');
  });

  it('a otra fecha sale de los movimientos y solo trae el tránsito a quien ve todas las bodegas', async () => {
    escenario.lecturas.valuadasAlCorte = [renglon()];

    const completo = await casoDeUso().ejecutar(operador, { corte: '2026-08-15' }, VISTA_COMPLETA);
    const limitado = await casoDeUso().ejecutar(operador, { corte: '2026-08-15' }, VISTA_DE_UNA_BODEGA);

    expect(escenario.lecturas.pedidos.conTransito).toEqual([true, false]);
    expect(completo.encabezado[1]?.valor).toContain('movimientos');
    expect(limitado.avisos).toContain('Solo las bodegas asignadas.');
  });

  it('suma por tipo, el total general y por categoría; sin costos.ver no trae montos', async () => {
    escenario.lecturas.valuadasAlCorte = [
      renglon(),
      renglon({ articuloCodigo: 'A2', tipoDeInventario: 'suministros', categoriaNombre: 'Oficina', valor: 500n }),
      renglon({ articuloCodigo: 'A3', valor: 1000n, bodegaNombre: 'Norte' }),
    ];

    const reporte = await casoDeUso().ejecutar(operador, { corte: '2026-08-15' }, VISTA_COMPLETA);
    const totales = reporte.filas.filter((f) => f.esTotal).map((f) => [f.grupo, f.celdas['valor']]);
    const sinCostos = await casoDeUso().ejecutar(
      operador,
      { corte: '2026-08-15' },
      { verCostos: false, veTodasLasBodegas: true },
    );

    expect(totales).toEqual([
      ['Mercadería', '35.00'],
      ['Suministros', '5.00'],
      [null, '40.00'],
      ['Totales por categoría', '35.00'],
      ['Totales por categoría', '5.00'],
    ]);
    expect(sinCostos.columnas.map((c) => c.clave)).not.toContain('valor');
  });
});

describe('artículos por vencer', () => {
  it('usa los días de aviso de la empresa y separa lo vencido de lo que está por vencer', async () => {
    escenario.lecturas.lotes = [
      {
        articuloCodigo: 'V1',
        articuloNombre: 'Leche',
        loteCodigo: 'L1',
        vencimiento: '2026-09-20',
        bodegaNombre: 'Central',
        cantidad: 5_0000n,
      },
      {
        articuloCodigo: 'V2',
        articuloNombre: 'Queso',
        loteCodigo: 'L2',
        vencimiento: '2026-10-10',
        bodegaNombre: 'Central',
        cantidad: 2_0000n,
      },
    ];

    const reporte = await new ReporteDeArticulosPorVencer(escenario.dependencias).ejecutar(
      operador,
      {},
      VISTA_COMPLETA,
    );

    expect(escenario.lecturas.pedidos.vencenHasta).toEqual(['2026-10-29']);
    expect(reporte.filas.map((f) => [f.grupo, f.celdas['diasParaVencer']])).toEqual([
      ['Vencidos', -9],
      ['Por vencer', 11],
    ]);
  });
});

describe('rotación y obsolescencia', () => {
  it('calcula la rotación, los días de inventario y marca lo que no se mueve', async () => {
    escenario.lecturas.rotacion = [
      {
        articuloCodigo: 'R1',
        articuloNombre: 'Rápido',
        tipoDeInventario: 'mercaderia',
        existenciaInicial: 10_0000n,
        existenciaFinal: 20_0000n,
        salidas: 30_0000n,
        costoDeLasSalidas: 9000n,
        ultimoMovimiento: '2026-06-28',
      },
      {
        articuloCodigo: 'R2',
        articuloNombre: 'Parado',
        tipoDeInventario: 'mercaderia',
        existenciaInicial: 5_0000n,
        existenciaFinal: 5_0000n,
        salidas: 0n,
        costoDeLasSalidas: 0n,
        ultimoMovimiento: '2025-05-10',
      },
    ];

    const reporte = await new ReporteDeRotacion(escenario.dependencias).ejecutar(
      operador,
      { desde: '2026-04-01', hasta: '2026-06-29' },
      VISTA_COMPLETA,
    );

    const [rapido, parado] = reporte.filas.map((f) => f.celdas);
    expect(rapido).toMatchObject({
      existenciaMedia: '15.0000',
      rotacion: '2.00',
      diasDeInventario: 45,
      sinMovimiento: 'No',
    });
    expect(parado).toMatchObject({ rotacion: '0.00', diasDeInventario: null, sinMovimiento: 'Sí' });
  });
});

describe('ajustes y faltantes', () => {
  it('agrupa por causa y dice si la factura está anotada, pendiente o no aplica', async () => {
    const base = {
      numeroDeAjuste: 1,
      fecha: '2026-09-01',
      estado: 'aprobado',
      bodegaNombre: 'Central',
      articuloCodigo: 'A1',
      articuloNombre: 'Uno',
      cantidad: -1_0000n,
      tieneSoporte: true,
      origen: 'venta_anulada',
      aprobadoPorNombre: 'Ana Paz',
      autoaprobada: false,
      aprobadoPorElDueno: false,
    };
    escenario.lecturas.ajustes = [
      { ...base, causa: 'robo_o_hurto', requiereFactura: false, factura: 'no_aplica' as const, facturaNumero: '' },
      {
        ...base,
        causa: 'sin_causa_exceptuada',
        requiereFactura: true,
        factura: 'pendiente' as const,
        facturaNumero: '',
      },
      {
        ...base,
        causa: 'sin_causa_exceptuada',
        requiereFactura: true,
        factura: 'anotada' as const,
        facturaNumero: 'A-123',
        autoaprobada: true,
        aprobadoPorElDueno: false,
      },
      {
        ...base,
        causa: 'sin_causa_exceptuada',
        requiereFactura: true,
        factura: 'no_se_factura' as const,
        facturaNumero: '',
      },
      {
        ...base,
        estado: 'anulado',
        causa: 'sin_causa_exceptuada',
        requiereFactura: true,
        factura: 'no_aplica' as const,
        facturaNumero: '',
      },
    ];

    const reporte = await new ReporteDeAjustesYFaltantes(escenario.dependencias).ejecutar(
      operador,
      { desde: '2026-09-01', hasta: '2026-09-30' },
      VISTA_COMPLETA,
    );

    expect(reporte.filas.filter((f) => !f.esTotal).map((f) => f.celdas['fel'])).toEqual([
      'No aplica',
      'Pendiente',
      'Anotada',
      'No se factura',
      'No aplica (anulado)',
    ]);
    expect(reporte.filas.filter((f) => !f.esTotal).map((f) => f.celdas['facturaNumero'])).toContain('A-123');
    expect(reporte.filas.filter((f) => !f.esTotal).map((f) => [f.celdas['origen'], f.celdas['autorizo']])).toEqual([
      ['Por venta anulada', 'Ana Paz'],
      ['Por venta anulada', 'Ana Paz'],
      ['Por venta anulada', 'Ana Paz (autoaprobada)'],
      ['Por venta anulada', 'Ana Paz'],
      ['Por venta anulada', 'Ana Paz'],
    ]);
    expect(reporte.filas.filter((f) => f.esTotal).map((f) => f.grupo)).toEqual([
      'Robo o hurto',
      'Sin causa exceptuada (lleva IVA)',
    ]);
  });
});

describe('cuadre del kardex', () => {
  it('exige alcance total y sale vacío cuando todo cuadra', async () => {
    const casoDeUso = new ReporteDeCuadreDelKardex(escenario.dependencias);

    await expect(casoDeUso.ejecutar(operador, {}, VISTA_DE_UNA_BODEGA)).rejects.toThrow(ReporteSinAlcanceTotal);
    const reporte = await casoDeUso.ejecutar(operador, {}, VISTA_COMPLETA);

    expect(reporte.filas).toEqual([]);
    expect(reporte.avisos).toEqual(['Todo cuadra: no hay diferencias.']);
  });
});

describe('exportar un reporte', () => {
  it('escribe el mismo reporte que se ve, sin lo que su lector no puede ver', async () => {
    escenario.lecturas.valuadasAlCorte = [renglon()];
    const escrito: string[][] = [];
    const exportar = new ExportarReporte(new ReporteDeExistenciasValuadas(escenario.dependencias), {
      escribir: async (reporte) => {
        escrito.push(reporte.columnas.map((c) => c.clave));
        return Buffer.from('xlsx');
      },
    });

    await exportar.ejecutar(operador, { corte: '2026-08-15' }, { verCostos: false, veTodasLasBodegas: true });

    expect(escrito[0]).not.toContain('valor');
    expect(escrito[0]).toContain('cantidad');
  });
});
