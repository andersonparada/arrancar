import { describe, expect, it } from 'vitest';
import type { CuadroFiscalYContable, DepreciacionDelPeriodo } from '../../servicios/tipos-de-reportes';
import type { EnBodegaODesasignados } from '../../servicios/tipos-de-reportes-de-bienes';
import { armarEnBodega } from './armado-de-bienes';
import { armarCuadro } from './armado-de-libros';
import { armarDepreciacion } from './armado-de-periodo';
import { armarReporte, estaVacio } from './armar-reporte';
import { DEFINICIONES_DE_REPORTES, DEFINICION_DE_RESPONSIVA, definicionDe } from './definiciones';
import { consultaDeFiltros, errorDeFiltros, filtrosIniciales, resumenDeFiltros } from './filtros-de-reporte';
import { nombreDeMes, opcionesDeMeses, rangoDelAnioHasta, rangoInicialDeMeses } from './meses';

const MESES = ['2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01'];

describe('meses', () => {
  it('escribe el mes sin correr días por la zona horaria', () => {
    expect(nombreDeMes('2026-09-01')).toBe('septiembre de 2026');
    expect(nombreDeMes('2026-13-01')).toBe('2026-13-01');
  });

  it('ofrece los meses cerrados del más reciente al más antiguo', () => {
    expect(opcionesDeMeses(MESES).map((opcion) => opcion.valor)).toEqual([
      '2026-03-01',
      '2026-02-01',
      '2026-01-01',
      '2025-12-01',
    ]);
  });

  it('propone desde el primer mes cerrado del año hasta el último', () => {
    expect(rangoInicialDeMeses(MESES)).toEqual({ desde: '2026-01-01', hasta: '2026-03-01' });
    expect(rangoInicialDeMeses([])).toEqual({ desde: '', hasta: '' });
  });

  it('propone del primero de enero a hoy', () => {
    expect(rangoDelAnioHasta('2026-11-24')).toEqual({ desde: '2026-01-01', hasta: '2026-11-24' });
  });
});

describe('filtros de reporte', () => {
  const depreciacion = definicionDe('depreciacion')!;
  const contexto = { meses: MESES, hoy: '2026-11-24' };

  it('abre con los meses cerrados y el año en curso', () => {
    expect(filtrosIniciales(depreciacion, contexto)).toEqual({ desde: '2026-01-01', hasta: '2026-03-01', libro: '' });
    expect(filtrosIniciales(definicionDe('cuadro')!, contexto)).toEqual({ corte: '', anio: '' });
    expect(filtrosIniciales(definicionDe('movimientos')!, contexto)).toMatchObject({
      desde: '2026-01-01',
      hasta: '2026-11-24',
    });
  });

  it('deja el año vacío para que el servidor use el del corte (enero de 2027 con el último cierre en 2026)', () => {
    const inicio = filtrosIniciales(definicionDe('cuadro')!, { meses: ['2026-12-01'], hoy: '2027-02-10' });
    expect(inicio.anio).toBe('');
    expect(consultaDeFiltros(inicio)).toEqual({});
  });

  it('manda al servidor solo lo que se llenó', () => {
    expect(consultaDeFiltros({ corte: '', claseId: 'c1', responsable: '  ' })).toEqual({ claseId: 'c1' });
  });

  it('dice cómo corregir los meses que faltan o están al revés', () => {
    expect(errorDeFiltros(depreciacion, { desde: '', hasta: '', libro: '' })).toMatch(/Elija desde el mes/);
    expect(errorDeFiltros(depreciacion, { desde: '2026-03-01', hasta: '2026-01-01', libro: '' })).toMatch(/posterior/);
    expect(errorDeFiltros(depreciacion, { desde: '2026-01-01', hasta: '2026-03-01', libro: '' })).toBeUndefined();
  });

  it('resume los filtros con nombres y deja el corte al reporte', () => {
    const registro = definicionDe('registro')!;
    const lineas = resumenDeFiltros(
      registro,
      { corte: '2026-01-01', claseId: 'c1', localidadId: '', estado: '' },
      (_c, v) => (v === 'c1' ? 'Vehículos' : v),
    );
    expect(lineas).toEqual(['Clase: Vehículos']);
  });

  it('cada reporte tiene su definición y la responsiva la suya', () => {
    expect(DEFINICIONES_DE_REPORTES).toHaveLength(9);
    expect(new Set(DEFINICIONES_DE_REPORTES.map((d) => d.ruta)).size).toBe(9);
    expect(definicionDe(DEFINICION_DE_RESPONSIVA.clave)).toBe(DEFINICION_DE_RESPONSIVA);
    for (const definicion of DEFINICIONES_DE_REPORTES)
      expect(() => armarReporte(definicion.clave, undefined as never)).toThrow();
  });
});

describe('armado de reportes', () => {
  it('la depreciación solo fiscal no muestra la cuota contable', () => {
    const dto: DepreciacionDelPeriodo = {
      desde: '2026-01-01',
      hasta: '2026-02-01',
      libro: 'fiscal',
      filas: [
        {
          ...{ activoId: 'a', codigo: 'AF-1', descripcion: 'Camión', claseNombre: 'Vehículos' },
          ...{ periodo: '2026-01-01', contable: '0.00', fiscal: '10.00', ocioso: true },
        },
      ],
      porClase: [{ nombre: 'Vehículos', contable: '0.00', fiscal: '10.00' }],
      porLocalidad: [],
      porDepartamento: [],
      total: { contable: '0.00', fiscal: '10.00' },
      cuotaFiscalDeBienesOciosos: '10.00',
    };
    const resultado = armarDepreciacion(dto);
    expect(resultado.secciones[0]?.columnas.map((c) => c.clave)).toEqual([
      ...['codigo', 'descripcion', 'claseNombre', 'periodo'],
      ...['fiscal', 'ocioso'],
    ]);
    expect(resultado.secciones[0]?.filas[0]).toMatchObject({ ocioso: 'Ocioso' });
    expect(resultado.totales.map((t) => t.etiqueta)).toEqual(['Cuota fiscal', 'De la fiscal: bienes ociosos (aparte)']);
    expect(resultado.lineas).toEqual(['Meses: enero de 2026 a febrero de 2026']);
  });

  it('el cuadro avisa qué mes falta cerrar para el activo neto del año anterior', () => {
    const base = {
      corte: '2026-03-01',
      anio: 2026,
      filas: [],
      total: { valorEnLibros: '1', valorFiscalPorDepreciar: '1', diferenciaTemporaria: '0' },
    };
    const sinCerrar: CuadroFiscalYContable = {
      ...base,
      isr: {
        depreciacionFiscalDelAnio: '5',
        cuotaFiscalDeBienesOciosos: '1',
        activoNetoContableDelAnioAnterior: null,
        cierreDelAnioAnterior: '2025-12-01',
      },
    };
    const neto = armarCuadro(sinCerrar).totales.at(-1);
    expect(neto).toMatchObject({ tipo: 'texto', valor: 'Falta cerrar diciembre de 2025' });
    expect(armarCuadro({ ...base, isr: null }).totales).toHaveLength(3);
  });

  it('en bodega resalta las filas que pasan del aviso', () => {
    const fila = {
      activoId: 'a',
      codigo: 'AF-1',
      descripcion: 'Laptop',
      claseNombre: 'Cómputo',
      tipoDeRegistro: 'activo' as const,
    };
    const resto = {
      cantidad: 1,
      enBodega: true,
      localidadNombre: null,
      responsable: null,
      desde: '2025-01-01',
      mesesEnBodega: 14,
      ocioso: false,
      valorEnLibros: '1.00',
    };
    const dto: EnBodegaODesasignados = {
      mesesDeAviso: 12,
      filas: [
        { ...fila, ...resto, pasaDelAviso: false },
        { ...fila, ...resto, pasaDelAviso: true },
      ],
    };
    const resultado = armarEnBodega(dto);
    expect(resultado.secciones[0]?.resaltadas).toEqual([1]);
    expect(resultado.nota).toMatch(/12 meses/);
  });

  it('sin filas el reporte está vacío', () => {
    const vacio = armarReporte('porUbicacion', { filas: [], totalDeUnidades: 0 });
    expect(estaVacio(vacio)).toBe(true);
  });
});
