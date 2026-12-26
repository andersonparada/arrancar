import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { puedeExportarReportes, reporteDeLaClave, reportesVisibles } from './catalogo-de-reportes';
import { ayudaDelReporte } from './ayuda-de-reportes';
import { CELDA_VACIA, textoDeCelda } from './textos-de-celda';
import { filasDeVista, marcasDe, repartirNotas } from './vista-de-reporte';

const con =
  (...permisos: string[]) =>
  (permiso: string): boolean =>
    permisos.includes(permiso);

describe('quién abre y exporta los reportes de Cultivos', () => {
  it('son catorce, y los de dinero piden ver costos', () => {
    expect(reportesVisibles(con('cultivos.reportes.ver', 'cultivos.costos.ver'))).toHaveLength(14);
    const sinCostos = reportesVisibles(con('cultivos.reportes.ver')).map((r) => r.clave);
    expect(sinCostos).toContain('balance-de-produccion');
    expect(sinCostos).not.toContain('rentabilidad');
    expect(sinCostos).not.toContain('deterioro-por-destino');
    expect(reportesVisibles(con('cultivos.costos.ver'))).toEqual([]);
    expect(reporteDeLaClave('no-existe')).toBeUndefined();
  });

  it('exportar pide ver y exportar', () => {
    expect(puedeExportarReportes(con('cultivos.reportes.exportar'))).toBe(false);
    expect(puedeExportarReportes(con('cultivos.reportes.ver'))).toBe(false);
    expect(puedeExportarReportes(con('cultivos.reportes.ver', 'cultivos.reportes.exportar'))).toBe(true);
  });

  it('la ayuda dice cómo ver el ciclo completo y qué hacer con el deterioro', () => {
    expect(ayudaDelReporte('rentabilidad', 'x').preguntas?.[0]?.respuesta).toContain('sus ventas y su cierre');
    expect(ayudaDelReporte('hoja-de-costo', 'x').preguntas?.[0]?.respuesta).toContain('corrija el presupuesto');
    expect(ayudaDelReporte('jornales', 'x').preguntas).toBeUndefined();
  });
});

describe('cómo se lee una celda', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('lo vacío es una raya y no un cero', () => {
    expect(textoDeCelda({ clave: 'margen', tipo: 'dinero' }, null)).toBe(CELDA_VACIA);
    expect(textoDeCelda({ clave: 'margen', tipo: 'dinero' }, '0.00')).toContain('0.00');
  });

  it('las cantidades conservan hasta cuatro decimales, para que un descuadre no salga en cero', () => {
    const cantidad = (valor: string) => textoDeCelda({ clave: 'diferencia', tipo: 'cantidad' }, valor);

    expect(cantidad('0.0040')).toBe('0.004');
    expect(cantidad('0.6989')).toBe('0.6989');
    expect(cantidad('12.5000')).toBe('12.50');
  });

  it('los códigos se leen con su nombre y el mes con el suyo', () => {
    expect(textoDeCelda({ clave: 'soporte', tipo: 'texto' }, 'informe_tecnico')).toBe('Informe técnico');
    expect(textoDeCelda({ clave: 'papel', tipo: 'texto' }, 'coproducto, principal')).toBe('Coproducto, Principal');
    expect(textoDeCelda({ clave: 'mes', tipo: 'fecha' }, '2026-08-01')).toBe('agosto 2026');
    expect(textoDeCelda({ clave: 'ciclo', tipo: 'texto' }, 'MZ-1')).toBe('MZ-1');
  });
});

describe('la tabla del reporte', () => {
  it('pone cada subtotal tras su ciclo y el total al final, con su rótulo', () => {
    const filas = filasDeVista({
      filas: [{ ciclo: 'A' }, { ciclo: 'A' }, { ciclo: 'B', pasaElUmbral: 'Sí' }],
      totales: { ciclo: null },
      rotuloDeTotales: 'Total de lo que usted ve',
      subtotales: { por: 'ciclo', filas: [{ ciclo: 'A' }] },
    });

    expect(filas.map((f) => f.tono)).toEqual(['normal', 'normal', 'subtotal', 'aviso', 'total']);
    expect(filas.at(-1)?.rotulo).toBe('Total de lo que usted ve');
  });

  it('sin filas no lleva total', () => {
    expect(filasDeVista({ filas: [], totales: { ciclo: null } })).toEqual([]);
  });

  it('separa los avisos de las explicaciones y las marcas entre sí', () => {
    const { avisos, explicaciones } = repartirNotas(['Solo incluye las bodegas que usted ve.', 'Margen: ingresos.']);

    expect(avisos).toEqual(['Solo incluye las bodegas que usted ve.']);
    expect(explicaciones).toEqual(['Margen: ingresos.']);
    expect(marcasDe('Costo provisional; Sin cosecha')).toEqual(['Costo provisional', 'Sin cosecha']);
    expect(marcasDe(null)).toEqual([]);
  });
});
