import { describe, expect, it } from 'vitest';
import { AVISO_DE_ABORTO } from './composables/reproduccion/textos-de-reproduccion';
import { DEFINICIONES_DE_REPORTES } from './composables/reportes/definiciones-de-reportes';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes';

describe('menú y rutas de los reportes de Ganadería', () => {
  it('cada reporte está en la sección Reportes y se ve con reportes.ver', () => {
    expect(ENTRADAS_DE_REPORTES).toHaveLength(DEFINICIONES_DE_REPORTES.length);
    for (const entrada of ENTRADAS_DE_REPORTES) {
      expect(entrada.seccion).toBe('reportes');
      expect(entrada.permiso).toBe('ganaderia.reportes.ver');
      expect(entrada.ruta).toMatch(/^\/ganaderia\/reportes\//);
    }
  });

  it('las entradas del menú no repiten título', () => {
    expect(new Set(ENTRADAS_DE_REPORTES.map((e) => e.titulo)).size).toBe(ENTRADAS_DE_REPORTES.length);
  });

  it('el kárdex tiene su ruta y ninguna otra necesita el permiso de exportar para abrirse', () => {
    const nombres = RUTAS_DE_REPORTES.map((r) => r.name);
    expect(nombres).toEqual(['ganaderia.reportes.kardex', 'ganaderia.reportes']);
    for (const ruta of RUTAS_DE_REPORTES) expect(ruta.meta?.permiso).toBe('ganaderia.reportes.ver');
  });
});

describe('aviso del aborto', () => {
  it('explica la diferencia con el nacido muerto', () => {
    expect(AVISO_DE_ABORTO).toMatch(/260 días/);
    expect(AVISO_DE_ABORTO).toMatch(/anote nacido muerto/);
  });
});
