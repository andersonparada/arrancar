import { describe, expect, it } from 'vitest';
import {
  CorteAnteriorAlPrimerCierre,
  CorteSinCerrar,
  RangoDeReporteInvalido,
  SinMesCerrado,
} from '../../../dominio/errores-de-reportes.js';
import { activoDeReporte, armarReportes, operadorDeReportes as operador } from '../../../pruebas/dobles-de-reportes.js';
import { ActivosTotalmenteDepreciados } from './activos-totalmente-depreciados.js';
import { CuadroFiscalYContable } from './cuadro-fiscal-y-contable.js';
import { DepreciacionDelPeriodo } from './depreciacion-del-periodo.js';
import { ObrasEnConstruccion } from './obras-en-construccion.js';
import { RegistroDeActivos } from './registro-de-activos.js';

describe('corte de los reportes', () => {
  it('sin meses cerrados no hay de dónde sacar el reporte', async () => {
    const { dependencias } = armarReportes(null);

    await expect(new RegistroDeActivos(dependencias).ejecutar(operador, {})).rejects.toBeInstanceOf(SinMesCerrado);
  });

  it('un corte posterior al último mes cerrado se rechaza; sin corte se usa el último cerrado', async () => {
    const { dependencias } = armarReportes('2026-09-01');
    const registro = new RegistroDeActivos(dependencias);

    await expect(registro.ejecutar(operador, { corte: '2026-10-01' })).rejects.toBeInstanceOf(CorteSinCerrar);
    expect((await registro.ejecutar(operador, {})).corte).toBe('2026-09-01');
    expect((await registro.ejecutar(operador, { corte: '2026-03-01' })).corte).toBe('2026-03-01');
  });

  it('un corte anterior al primer mes cerrado se rechaza', async () => {
    const { dependencias } = armarReportes('2026-09-01', '2026-04-01');
    const registro = new RegistroDeActivos(dependencias);

    await expect(registro.ejecutar(operador, { corte: '2026-03-01' })).rejects.toBeInstanceOf(
      CorteAnteriorAlPrimerCierre,
    );
    expect((await registro.ejecutar(operador, { corte: '2026-04-01' })).corte).toBe('2026-04-01');
  });
});

describe('corte en el mes de la carga inicial', () => {
  it('se acepta el mes de la carga cuando es el anterior al primer cierre, y no uno más atrás', async () => {
    const { dependencias, consultas } = armarReportes('2026-09-01', '2026-01-01');
    consultas.mesDeCarga = '2025-12-01';
    const registro = new RegistroDeActivos(dependencias);

    expect((await registro.ejecutar(operador, { corte: '2025-12-01' })).corte).toBe('2025-12-01');
    await expect(registro.ejecutar(operador, { corte: '2025-11-01' })).rejects.toBeInstanceOf(
      CorteAnteriorAlPrimerCierre,
    );
  });

  it('sin carga inicial en ese mes, un corte anterior al primer cierre se rechaza', async () => {
    const { dependencias } = armarReportes('2026-09-01', '2026-01-01');

    await expect(
      new RegistroDeActivos(dependencias).ejecutar(operador, { corte: '2025-12-01' }),
    ).rejects.toBeInstanceOf(CorteAnteriorAlPrimerCierre);
  });
});

describe('registro de activos fijos', () => {
  it('da las cifras de los dos libros por activo y los totales por clase y generales', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      activoDeReporte(),
      activoDeReporte({ id: 'a2', codigo: 'AF-0002', costoCentavos: 10_000_000, baseFiscalCentavos: 10_000_000 }),
      activoDeReporte({
        id: 'a3',
        codigo: 'AF-0003',
        claseNombre: 'Cómputo',
        costoCentavos: 500_000,
        baseFiscalCentavos: 0,
      }),
    ];

    const registro = await new RegistroDeActivos(dependencias).ejecutar(operador, {});

    expect(registro.filas[0]).toMatchObject({
      ...{ costo: '250000.00', depreciacionAcumuladaContable: '37500.00', valorEnLibros: '212500.00' },
      ...{ baseFiscal: '250000.00', depreciacionAcumuladaFiscal: '50000.00', valorFiscalPorDepreciar: '200000.00' },
    });
    expect(registro.totalesPorClase.map((total) => [total.clase, total.costo])).toEqual([
      ['Cómputo', '5000.00'],
      ['Vehículos', '350000.00'],
    ]);
    expect(registro.total.costo).toBe('355000.00');
    expect(consultas.criterios[0]).toMatchObject({ tiposDeRegistro: ['activo'], corte: { ultimoDia: '2026-09-30' } });
  });
});

describe('depreciación del período', () => {
  const cuota = { activoId: 'a1', codigo: 'AF-0001', descripcion: 'Pick-up', claseNombre: 'Vehículos' };
  const cuotas = [
    { ...cuota, periodo: '2026-09-01', libro: 'contable' as const, montoCentavos: 416_667, ocioso: true },
    { ...cuota, periodo: '2026-09-01', libro: 'fiscal' as const, montoCentavos: 416_667, ocioso: true },
  ].map((fila) => ({ ...fila, localidadNombre: 'Finca', departamentoNombre: null }));

  it('el rango debe ir de menor a mayor y terminar en un mes cerrado', async () => {
    const { dependencias } = armarReportes('2026-09-01');
    const reporte = new DepreciacionDelPeriodo(dependencias);

    await expect(reporte.ejecutar(operador, { desde: '2026-09-01', hasta: '2026-01-01' })).rejects.toBeInstanceOf(
      RangoDeReporteInvalido,
    );
    await expect(reporte.ejecutar(operador, { desde: '2026-01-01', hasta: '2026-10-01' })).rejects.toBeInstanceOf(
      CorteSinCerrar,
    );
  });

  it('da las cuotas por activo y mes, los totales y la cuota fiscal de los ociosos en línea aparte', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.cuotasGuardadas = cuotas;

    const reporte = await new DepreciacionDelPeriodo(dependencias).ejecutar(operador, {
      desde: '2026-09-01',
      hasta: '2026-09-01',
    });

    expect(reporte.filas).toEqual([expect.objectContaining({ contable: '4166.67', fiscal: '4166.67', ocioso: true })]);
    expect(reporte.total).toEqual({ contable: '4166.67', fiscal: '4166.67' });
    expect(reporte.cuotaFiscalDeBienesOciosos).toBe('4166.67');
    expect(reporte.porLocalidad).toEqual([{ nombre: 'Finca', contable: '4166.67', fiscal: '4166.67' }]);
  });
});

describe('cuadro fiscal y contable', () => {
  it('da valor en libros, valor fiscal por depreciar y diferencia temporaria, sin ISR si el régimen no es sobre utilidades', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [activoDeReporte()];
    consultas.regimen = 'opcional_simplificado';

    const cuadro = await new CuadroFiscalYContable(dependencias).ejecutar(operador, {});

    expect(cuadro.filas[0]).toMatchObject({
      valorEnLibros: '212500.00',
      valorFiscalPorDepreciar: '200000.00',
      diferenciaTemporaria: '12500.00',
    });
    expect(cuadro.total.diferenciaTemporaria).toBe('12500.00');
    expect(cuadro.isr).toBeNull();
  });

  it('con ISR sobre utilidades da el activo neto contable de diciembre del año anterior solo como cifra', async () => {
    const { dependencias, consultas } = armarReportes('2026-09-01');
    consultas.filas = [activoDeReporte()];
    consultas.regimen = 'utilidades';
    consultas.cuotasGuardadas = [
      {
        ...{ activoId: 'a1', codigo: 'AF-0001', descripcion: 'Pick-up', claseNombre: 'Vehículos' },
        ...{ periodo: '2026-02-01', libro: 'fiscal', montoCentavos: 416_667, ocioso: false },
        ...{ localidadNombre: null, departamentoNombre: null },
      },
    ];

    const cuadro = await new CuadroFiscalYContable(dependencias).ejecutar(operador, {});

    expect(cuadro.anio).toBe(2026);
    expect(cuadro.isr).toEqual({
      depreciacionFiscalDelAnio: '4166.67',
      cuotaFiscalDeBienesOciosos: '0.00',
      activoNetoContableDelAnioAnterior: '212500.00',
      cierreDelAnioAnterior: '2025-12-01',
    });
    expect(consultas.criterios.at(-1)).toMatchObject({ corte: { periodo: '2025-12-01', ultimoDia: '2025-12-31' } });
  });

  it('la depreciación fiscal deducible es el total del año y la de los ociosos se muestra aparte, ya incluida', async () => {
    const { dependencias, consultas } = armarReportes('2026-09-01');
    consultas.filas = [activoDeReporte()];
    consultas.regimen = 'utilidades';
    const cuota = (activoId: string, montoCentavos: number, ocioso: boolean) => ({
      ...{ activoId, codigo: activoId, descripcion: 'Bien', claseNombre: 'Vehículos' },
      ...{ periodo: '2026-02-01', libro: 'fiscal' as const, montoCentavos, ocioso },
      ...{ localidadNombre: null, departamentoNombre: null },
    });
    consultas.cuotasGuardadas = [cuota('a1', 1_100_000, false), cuota('a2', 100_000, true)];

    const cuadro = await new CuadroFiscalYContable(dependencias).ejecutar(operador, {});

    expect(cuadro.isr).toMatchObject({ depreciacionFiscalDelAnio: '12000.00', cuotaFiscalDeBienesOciosos: '1000.00' });
  });

  it('con la carga inicial al cierre del mes anterior al primer cierre, el ISO del primer año sale de los saldos', async () => {
    const { dependencias, consultas } = armarReportes('2026-09-01', '2026-01-01');
    consultas.filas = [activoDeReporte()];
    consultas.regimen = 'utilidades';
    consultas.mesDeCarga = '2025-12-01';

    const cuadro = await new CuadroFiscalYContable(dependencias).ejecutar(operador, { anio: 2026 });

    expect(cuadro.isr?.activoNetoContableDelAnioAnterior).toBe('212500.00');
  });

  it('si diciembre del año anterior no está cerrado, la cifra del ISO queda en blanco', async () => {
    const { dependencias, consultas } = armarReportes('2026-09-01');
    consultas.regimen = 'utilidades';

    const cuadro = await new CuadroFiscalYContable(dependencias).ejecutar(operador, { anio: 2027 });

    expect(cuadro.isr?.activoNetoContableDelAnioAnterior).toBeNull();
  });
});

describe('ISO anterior al primer cierre', () => {
  it('si diciembre del año anterior es anterior al primer mes cerrado, la cifra queda en blanco', async () => {
    const { dependencias, consultas } = armarReportes('2026-09-01', '2026-04-01');
    consultas.filas = [activoDeReporte()];
    consultas.regimen = 'utilidades';

    const cuadro = await new CuadroFiscalYContable(dependencias).ejecutar(operador, { anio: 2026 });

    expect(cuadro.isr?.activoNetoContableDelAnioAnterior).toBeNull();
  });
});

describe('totalmente depreciados y obras en construcción', () => {
  it('los totalmente depreciados son los que siguen en uso con el libro en su valor residual', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      activoDeReporte({ acumuladaContableCentavos: 22_500_000, valorResidualCentavos: 2_500_000 }),
      activoDeReporte({ id: 'a2', codigo: 'AF-0002' }),
    ];

    const reporte = await new ActivosTotalmenteDepreciados(dependencias).ejecutar(operador, {});

    expect(reporte.filas.map((fila) => fila.codigo)).toEqual(['AF-0001']);
    expect(reporte.filas[0]).toMatchObject({ valorEnLibros: '25000.00', mesesDeAntiguedad: 8 });
  });

  it('las obras salen con sus meses desde la adquisición, las más viejas primero', async () => {
    const { dependencias, consultas } = armarReportes();
    consultas.filas = [
      activoDeReporte({ estado: 'en_construccion', fechaDeAdquisicion: '2026-06-20', fechaDeInicioDeUso: null }),
      activoDeReporte({ id: 'a2', codigo: 'AF-0002', estado: 'en_construccion', fechaDeAdquisicion: '2025-09-01' }),
    ];

    const reporte = await new ObrasEnConstruccion(dependencias).ejecutar(operador, {});

    expect(reporte.filas.map((fila) => [fila.codigo, fila.mesesDeAntiguedad])).toEqual([
      ['AF-0002', 12],
      ['AF-0001', 3],
    ]);
  });
});
