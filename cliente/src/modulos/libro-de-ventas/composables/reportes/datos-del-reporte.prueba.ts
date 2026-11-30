import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { PROBLEMAS_DEL_REPORTE } from '../../textos-de-reportes';
import {
  consultaDe,
  lineasDeImpresion,
  mesesDelRango,
  opcionesDeAnio,
  parametroDe,
  parametrosPorOmision,
  problemaDelReporte,
  reporteTrasLaTecla,
  resumenDelRango,
} from './datos-del-reporte';

const hoy = new Date(2026, 9, 5);

describe('datos del reporte', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('abre de enero al mes en curso, con corte hoy y el año en curso', () => {
    expect(parametrosPorOmision(hoy)).toEqual({
      desde: '2026-01',
      hasta: '2026-10',
      corte: '2026-10-05',
      anio: '2026',
    });
  });

  it('cuenta los meses con los dos extremos y avisa del rango al revés o largo', () => {
    const base = parametrosPorOmision(hoy);
    expect(mesesDelRango(base)).toBe(10);
    expect(problemaDelReporte('rango', base)).toBeNull();
    expect(problemaDelReporte('rango', { ...base, desde: '2026-10', hasta: '2026-03' })).toBe(
      PROBLEMAS_DEL_REPORTE.alReves,
    );
    expect(problemaDelReporte('rango', { ...base, desde: '2024-01', hasta: '2026-01' })).toBe(
      PROBLEMAS_DEL_REPORTE.muyLargo,
    );
    expect(problemaDelReporte('rango', { ...base, desde: '2024-11', hasta: '2026-10' })).toBeNull();
  });

  it('pide la fecha de corte completa solo en el reporte que la usa', () => {
    const base = parametrosPorOmision(hoy);
    expect(problemaDelReporte('corte', { ...base, corte: '' })).toBe(PROBLEMAS_DEL_REPORTE.corteInvalido);
    expect(problemaDelReporte('corte', base)).toBeNull();
    expect(problemaDelReporte('anio', { ...base, corte: '' })).toBeNull();
  });

  it('manda al servidor solo el parámetro del reporte', () => {
    const base = parametrosPorOmision(hoy);
    expect(consultaDe('rango', base)).toEqual({ desde: '2026-01', hasta: '2026-10' });
    expect(consultaDe('corte', base)).toEqual({ corte: '2026-10-05' });
    expect(consultaDe('anio', base)).toEqual({ anio: '2026' });
  });

  it('sabe qué parámetro pide cada reporte', () => {
    expect(parametroDe('debito-fiscal')).toBe('rango');
    expect(parametroDe('retenciones-sin-constancia')).toBe('corte');
    expect(parametroDe('ventas-del-anio-del-pequeno-contribuyente')).toBe('anio');
  });

  it('resume el rango en palabras', () => {
    expect(resumenDelRango({ desde: '2026-01', hasta: '2026-03' })).toBe('De Enero de 2026 a Marzo de 2026 (3 meses)');
    expect(resumenDelRango({ desde: '2026-05', hasta: '2026-05' })).toBe('Mayo de 2026 (1 mes)');
  });

  it('ofrece los años y conserva el escogido aunque sea antiguo', () => {
    expect(opcionesDeAnio(hoy, '2026')[0]?.valor).toBe('2027');
    expect(opcionesDeAnio(hoy, '2015').map((o) => o.valor)).toContain('2015');
  });

  it('escribe las líneas del encabezado de papel según el parámetro', () => {
    const base = parametrosPorOmision(hoy);
    expect(lineasDeImpresion('ventas-por-cliente', base)[0]).toContain('Enero de 2026');
    expect(lineasDeImpresion('ventas-del-anio-del-pequeno-contribuyente', base)).toEqual(['Año: 2026']);
    expect(lineasDeImpresion('retenciones-sin-constancia', base)[0]).toContain('Fecha de corte');
  });

  it('mueve la pestaña con las flechas, Inicio y Fin, dando la vuelta', () => {
    expect(reporteTrasLaTecla('debito-fiscal', 'ArrowRight')).toBe('retenciones-recibidas');
    expect(reporteTrasLaTecla('debito-fiscal', 'ArrowLeft')).toBe('ventas-del-anio-del-pequeno-contribuyente');
    expect(reporteTrasLaTecla('ventas-por-cliente', 'Home')).toBe('debito-fiscal');
    expect(reporteTrasLaTecla('ventas-por-cliente', 'End')).toBe('ventas-del-anio-del-pequeno-contribuyente');
    expect(reporteTrasLaTecla('ventas-por-cliente', 'a')).toBeNull();
  });
});
