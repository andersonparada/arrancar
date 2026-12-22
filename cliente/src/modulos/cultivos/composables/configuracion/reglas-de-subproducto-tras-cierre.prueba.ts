import { describe, expect, it } from 'vitest';
import {
  AVISO_DEL_ENLACE_DE_OTROS_INGRESOS,
  avisoDeSubproductosContradictorios,
  ayudaDeSubproductoTrasCierre,
  opcionesDeSubproductoTrasCierre,
  textoDeLaOpcionHeredada,
} from './reglas-de-subproducto-tras-cierre';

describe('configuración del subproducto con el ciclo cerrado', () => {
  it('«otros ingresos» siempre se puede elegir', () => {
    const opcion = opcionesDeSubproductoTrasCierre().find((o) => o.valor === 'otros_ingresos');
    expect(opcion).toEqual({ valor: 'otros_ingresos', texto: 'Recibir como otros ingresos' });
  });

  it('la ayuda de «otros ingresos» pide el enlace en Contabilidad antes de cosechar', () => {
    const ayuda = ayudaDeSubproductoTrasCierre('otros_ingresos');
    expect(ayuda).toContain(AVISO_DEL_ENLACE_DE_OTROS_INGRESOS);
    expect(ayuda).toMatch(/Sin ese enlace, la cosecha se rechaza/);
    expect(ayudaDeSubproductoTrasCierre('costo_cero')).not.toContain(AVISO_DEL_ENLACE_DE_OTROS_INGRESOS);
  });

  it('la advertencia del 31 de diciembre sale solo con «otros ingresos» y no cita artículos de ley', () => {
    const ayuda = ayudaDeSubproductoTrasCierre('otros_ingresos');
    expect(ayuda).toMatch(/31 de diciembre/);
    expect(ayuda).not.toMatch(/artículo/i);
    expect(ayudaDeSubproductoTrasCierre('rechazar')).not.toMatch(/31 de diciembre/);
  });

  it('avisa, sin bloquear, si los sueltos se rechazan y los de ciclo cerrado se aceptan', () => {
    expect(avisoDeSubproductosContradictorios('rechazar', 'costo_cero')).toMatch(/Revise/);
    expect(avisoDeSubproductosContradictorios('rechazar', 'rechazar')).toBe('');
    expect(avisoDeSubproductosContradictorios('valor_neto_con_tope', 'otros_ingresos')).toBe('');
  });
});

describe('la opción heredada', () => {
  it('muestra el texto de la opción y no su clave interna', () => {
    expect(textoDeLaOpcionHeredada('costo_cero')).toBe('Heredado: Recibir a costo cero');
    expect(textoDeLaOpcionHeredada('otros_ingresos')).toBe('Heredado: Recibir como otros ingresos');
  });
});
