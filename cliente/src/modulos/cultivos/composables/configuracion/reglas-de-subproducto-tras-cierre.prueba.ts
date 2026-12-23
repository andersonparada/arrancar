import { describe, expect, it } from 'vitest';
import {
  AVISO_DEL_ENLACE_DE_OTROS_INGRESOS,
  avisoDeSubproductosContradictorios,
  ayudaDeSubproductoTrasCierre,
} from './reglas-de-subproducto-tras-cierre';

describe('configuración del subproducto con el ciclo cerrado', () => {
  it('la ayuda de «otros ingresos» pide el enlace en Contabilidad antes de cosechar', () => {
    const ayuda = ayudaDeSubproductoTrasCierre('otros_ingresos', true);
    expect(ayuda).toContain(AVISO_DEL_ENLACE_DE_OTROS_INGRESOS);
    expect(ayuda).toMatch(/Sin ese enlace, la cosecha se rechaza/);
    expect(ayudaDeSubproductoTrasCierre('costo_cero', true)).not.toContain(AVISO_DEL_ENLACE_DE_OTROS_INGRESOS);
  });

  it('sin Contabilidad no la nombra, pero sí advierte del 31 de diciembre', () => {
    const ayuda = ayudaDeSubproductoTrasCierre('otros_ingresos', false);
    expect(ayuda).not.toContain('Contabilidad');
    expect(ayuda).toMatch(/31 de diciembre/);
  });

  it('la advertencia del 31 de diciembre sale solo con «otros ingresos» y no cita artículos de ley', () => {
    const ayuda = ayudaDeSubproductoTrasCierre('otros_ingresos', true);
    expect(ayuda).toMatch(/31 de diciembre/);
    expect(ayuda).not.toMatch(/artículo/i);
    expect(ayudaDeSubproductoTrasCierre('rechazar', true)).not.toMatch(/31 de diciembre/);
  });

  it('avisa, sin bloquear, si los sueltos se rechazan y los de ciclo cerrado se aceptan', () => {
    expect(avisoDeSubproductosContradictorios('rechazar', 'costo_cero')).toMatch(/Revise/);
    expect(avisoDeSubproductosContradictorios('rechazar', 'rechazar')).toBe('');
    expect(avisoDeSubproductosContradictorios('valor_neto_con_tope', 'otros_ingresos')).toBe('');
  });
});
