import { describe, expect, it } from 'vitest';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import { activoDeReporte, armarReportes, operadorDeReportes as operador } from '../../../pruebas/dobles-de-reportes.js';
import { ActivosPorLocalidadYResponsable } from './activos-por-localidad-y-responsable.js';
import { EnBodegaOSinAsignar } from './en-bodega-o-sin-asignar.js';
import { ExistenciasDeBienesDeUso } from './existencias-de-bienes-de-uso.js';
import { MovimientosDelPeriodo } from './movimientos-del-periodo.js';
import { ResponsivaPorResponsable } from './responsiva-por-responsable.js';

const sillas = (cambios: Partial<FilaDeActivoParaReporte> = {}) =>
  activoDeReporte({
    ...{ id: 's1', codigo: 'AF-0100', descripcion: 'Silla', claseNombre: 'Mobiliario', claseId: 'mobiliario' },
    ...{ tipoDeRegistro: 'bien_de_control', cantidad: 20, costoCentavos: 0, baseFiscalCentavos: 0 },
    ...{ acumuladaContableCentavos: 0, acumuladaFiscalCentavos: 0, ...cambios },
  });

describe('existencias de bienes de uso', () => {
  it('cuenta unidades en bodega, entregadas y en construcción, y puede quedarse con lo que hay en bodega', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      sillas({ id: 's1' }),
      sillas({ id: 's2', codigo: 'AF-0101', cantidad: 30, enBodega: true }),
      activoDeReporte({ id: 'p1', codigo: 'AF-0001', enBodega: false }),
    ];
    const existencias = new ExistenciasDeBienesDeUso(dependencias);

    const todo = await existencias.ejecutar(operador, {});
    const enBodega = await existencias.ejecutar(operador, { soloEnBodega: true });

    expect(todo.total).toEqual({ unidadesTotales: 51, enBodega: 30, entregadas: 21, enConstruccion: 0 });
    expect(todo.filas.find((fila) => fila.descripcion === 'Silla')).toMatchObject({ unidadesTotales: 50 });
    expect(enBodega.filas.map((fila) => fila.descripcion)).toEqual(['Silla']);
  });
});

describe('bienes de control con costo', () => {
  const deControl = () =>
    sillas({ id: 'c1', codigo: 'AF-0200', costoCentavos: 500_000, enBodega: true, responsable: null });

  it('en bodega o sin asignar muestran el valor en libros en cero: no están en el balance', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [deControl()];

    const reporte = await new EnBodegaOSinAsignar(dependencias).ejecutar(operador, {});

    expect(reporte.filas[0]).toMatchObject({ codigo: 'AF-0200', valorEnLibros: '0.00' });
  });

  it('las existencias lo cuentan con costo de referencia y valor en libros en cero', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [deControl()];

    const existencias = await new ExistenciasDeBienesDeUso(dependencias).ejecutar(operador, {});

    expect(existencias.filas[0]).toMatchObject({ costo: '5000.00', valorEnLibros: '0.00' });
  });
});

describe('en bodega o sin asignar', () => {
  it('trae lo que está en bodega o sin responsable, con sus meses, resaltando lo que pasa del aviso', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      sillas({ id: 'b1', codigo: 'AF-0100', enBodega: true, enBodegaDesde: '2026-02-10', responsable: null }),
      sillas({ id: 'b2', codigo: 'AF-0101', enBodega: true, enBodegaDesde: '2026-08-01', responsable: null }),
      sillas({ id: 'b3', codigo: 'AF-0102', responsable: null, ultimoTraslado: '2026-04-01' }),
      activoDeReporte({ id: 'x', codigo: 'AF-0001' }),
    ];

    const reporte = await new EnBodegaOSinAsignar(dependencias).ejecutar(operador, {});

    expect(reporte.mesesDeAviso).toBe(6);
    expect(reporte.filas.map((fila) => [fila.codigo, fila.mesesEnBodega, fila.pasaDelAviso])).toEqual([
      ['AF-0100', 8, true],
      ['AF-0102', 6, false],
      ['AF-0101', 2, false],
    ]);
    expect(consultas.criterios[0]).toMatchObject({ estado: 'en_uso', corte: null });
  });

  it('los meses mínimos dejan fuera lo reciente', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      sillas({ id: 'b1', enBodega: true, enBodegaDesde: '2026-02-10' }),
      sillas({ id: 'b2', codigo: 'AF-0101', enBodega: true, enBodegaDesde: '2026-08-01' }),
    ];

    const reporte = await new EnBodegaOSinAsignar(dependencias).ejecutar(operador, { mesesMinimos: 3 });

    expect(reporte.filas.map((fila) => fila.codigo)).toEqual(['AF-0100']);
  });
});

describe('responsiva por responsable', () => {
  it('agrupa por responsable con el título configurado, sin lo que está en bodega ni lo que no tiene responsable', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      sillas({ id: 's1', responsable: 'Juan Pérez' }),
      activoDeReporte({
        id: 'p1',
        codigo: 'AF-0001',
        responsable: 'Juan Pérez',
        numeroDeSerie: 'SN-1',
        placa: 'P-123ABC',
        cantidad: 1,
      }),
      sillas({ id: 's2', codigo: 'AF-0101', responsable: 'Ana López' }),
      sillas({ id: 's3', codigo: 'AF-0102', enBodega: true, responsable: 'Ana López' }),
      sillas({ id: 's4', codigo: 'AF-0103', responsable: null }),
    ];

    const responsiva = await new ResponsivaPorResponsable(dependencias).ejecutar(operador, {});

    expect(responsiva.titulo).toBe('Constancia de entrega');
    expect(responsiva.fecha).toBe('2026-10-15');
    expect(responsiva.responsables.map((r) => [r.responsable, r.totalDeUnidades])).toEqual([
      ['Ana López', 20],
      ['Juan Pérez', 21],
    ]);
    expect(responsiva.responsables[1]!.bienes.find((bien) => bien.codigo === 'AF-0001')).toMatchObject({
      numeroDeSerie: 'SN-1',
      placa: 'P-123ABC',
      fechaDeEntrega: '2026-02-01',
    });
  });
});

describe('activos por localidad y responsable', () => {
  it('ordena por localidad, departamento y responsable y suma las unidades', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      sillas({ id: 's1', codigo: 'AF-0100', localidadNombre: 'Oficina', responsable: 'Zoila' }),
      activoDeReporte({ id: 'p1', codigo: 'AF-0001', localidadNombre: 'Finca', responsable: 'Juan' }),
      sillas({ id: 's2', codigo: 'AF-0101', localidadNombre: 'Oficina', responsable: 'Ana' }),
    ];

    const reporte = await new ActivosPorLocalidadYResponsable(dependencias).ejecutar(operador, {});

    expect(reporte.filas.map((fila) => fila.codigo)).toEqual(['AF-0001', 'AF-0101', 'AF-0100']);
    expect(reporte.totalDeUnidades).toBe(41);
  });
});

describe('movimientos del período', () => {
  const baja = {
    ...{ tipo: 'venta' as const, fecha: '2026-09-20', activoId: 'a1', codigo: 'AF-0001', descripcion: 'Pick-up' },
    ...{ detalle: 'Venta', montoCentavos: 25_000_000, costoFiscalCentavos: 25_000_000, precioCentavos: 20_000_000 },
    ...{ resultadoContableCentavos: -500_000, resultadoFiscalCentavos: 1_000_000 },
  };

  it('da los movimientos con sus resultados en texto y filtra por tipo', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.movimientosGuardados = [
      baja,
      {
        ...{ tipo: 'alta', fecha: '2026-09-01', activoId: 'a2', codigo: 'AF-0002', descripcion: 'Moto' },
        ...{ detalle: 'Alta del activo', montoCentavos: null, costoFiscalCentavos: null, precioCentavos: null },
        ...{ resultadoContableCentavos: null, resultadoFiscalCentavos: null },
      },
    ];
    const reporte = new MovimientosDelPeriodo(dependencias);

    const ventas = await reporte.ejecutar(operador, { desde: '2026-09-01', hasta: '2026-09-30', tipo: 'venta' });

    expect(ventas.filas).toEqual([
      expect.objectContaining({ precio: '200000.00', resultadoContable: '-5000.00', resultadoFiscal: '10000.00' }),
    ]);
    expect((await reporte.ejecutar(operador, { desde: '2026-09-01', hasta: '2026-09-30' })).filas).toHaveLength(2);
  });

  it('el rango debe ir de menor a mayor', async () => {
    const { dependencias } = armarReportes();

    await expect(
      new MovimientosDelPeriodo(dependencias).ejecutar(operador, { desde: '2026-10-01', hasta: '2026-09-01' }),
    ).rejects.toBeInstanceOf(RangoDeReporteInvalido);
  });
});
