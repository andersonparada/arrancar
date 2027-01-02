import { describe, expect, it } from 'vitest';
import type { ProductoPorElegir } from '../../servicios/su-factura.api';
import {
  avisoSinConceptos,
  ayudaDelPropuesto,
  conceptosPedidos,
  elegidosAlAbrir,
  explicacionDeLoQueFalta,
  faltaDeConceptos,
  tiposSinConceptos,
  vaAOtraCuenta,
} from './conceptos-de-su-factura';

const producto = (cambios: Partial<ProductoPorElegir> = {}): ProductoPorElegir => ({
  ...{ productoId: 'p1', nombre: 'Maíz', tipo: 'bien', propuestoId: 'c1', esElDeHoy: true },
  conceptos: [
    { id: 'c1', nombre: 'Granos', otraCuenta: false },
    { id: 'c2', nombre: 'Sacos', otraCuenta: true },
  ],
  ...cambios,
});

describe('«Falta decir qué se vendió»', () => {
  it('abre con el propuesto y lo manda por producto', () => {
    const productos = [producto()];
    const elegidos = elegidosAlAbrir(productos);

    expect(faltaDeConceptos(productos, elegidos)).toBeNull();
    expect(conceptosPedidos(productos, elegidos)).toEqual([{ productoId: 'p1', conceptoDeIngresoId: 'c1' }]);
    expect(ayudaDelPropuesto(productos[0]!, 'c1')).toContain('el producto tiene hoy');
    expect(ayudaDelPropuesto(productos[0]!, 'c2')).toBeUndefined();
    expect(vaAOtraCuenta(productos[0]!, 'c2')).toBe(true);
    expect(vaAOtraCuenta(productos[0]!, 'c1')).toBe(false);
  });

  it('sin propuesto, dice de cuál producto falta', () => {
    const productos = [producto({ propuestoId: null })];

    expect(faltaDeConceptos(productos, elegidosAlAbrir(productos))).toBe('Diga el concepto de ingreso de «Maíz».');
  });

  it('habla en singular o en plural', () => {
    expect(explicacionDeLoQueFalta(1)).toContain('este producto no tenía');
    expect(explicacionDeLoQueFalta(2)).toContain('Elíjalos');
  });

  it('sin conceptos del tipo dice quién puede crearlos', () => {
    const productos = [producto({ conceptos: [] }), producto({ productoId: 'p2', conceptos: [] })];

    expect(tiposSinConceptos(productos)).toEqual(['bien']);
    expect(avisoSinConceptos('bien', true)).toBe(
      'No hay conceptos de ingreso para bienes. Cree uno y vuelva a esta venta.',
    );
    expect(avisoSinConceptos('servicio', false)).toContain('Pida a la persona que administra la empresa');
  });
});
