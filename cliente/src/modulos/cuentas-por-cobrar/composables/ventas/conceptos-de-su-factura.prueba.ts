import { describe, expect, it } from 'vitest';
import type { ProductoPorElegir } from '../../servicios/su-factura.api';
import {
  avisoSinConceptos,
  comoReactivar,
  ayudaDelPropuesto,
  conceptosPedidos,
  elegidosAlAbrir,
  explicacionDeLoQueFalta,
  faltaDeConceptos,
  faltaPorInactivos,
  textoDelInactivo,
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

  it('sin ningún concepto que elegir no pide elegirlo', () => {
    const productos = [producto({ propuestoId: null, conceptos: [] })];

    expect(faltaDeConceptos(productos, elegidosAlAbrir(productos))).toBe(
      'No hay un concepto de ingreso que elegir para «Maíz».',
    );
  });

  it('al volver a traer la lista conserva lo elegido que todavía se ofrece', () => {
    const maiz = producto({ propuestoId: null });
    const sacos = producto({ productoId: 'p2', propuestoId: 'c1', conceptos: [producto().conceptos[0]!] });

    expect(elegidosAlAbrir([maiz, sacos], { p1: 'c2', p2: 'c2' })).toEqual({ p1: 'c2', p2: 'c1' });
  });

  it('del concepto inactivo dice qué se vendió con él y quién lo reactiva', () => {
    const inactivo = { conceptoId: 'c1', nombre: 'Granos', productos: ['Maíz', 'Frijol'] };

    expect(textoDelInactivo(inactivo)).toBe(
      '«Maíz» y «Frijol» se vendieron con el concepto «Granos», que hoy está inactivo.',
    );
    expect(textoDelInactivo({ ...inactivo, productos: ['Maíz'] })).toContain('«Maíz» se vendió con');
    expect(comoReactivar(true)).toContain('Reactívelo en Conceptos de ingreso');
    expect(comoReactivar(false)).toContain('Pida a la persona que administra la empresa');
    expect(faltaPorInactivos([inactivo])).toBe('Falta reactivar el concepto «Granos».');
    expect(faltaPorInactivos([])).toBeNull();
  });

  it('habla en singular o en plural', () => {
    expect(explicacionDeLoQueFalta(1)).toContain('este producto no tenía');
    expect(explicacionDeLoQueFalta(2)).toContain('Elíjalos');
  });

  it('sin conceptos del tipo dice quién puede crearlos', () => {
    const productos = [producto({ conceptos: [] }), producto({ productoId: 'p2', conceptos: [] })];

    expect(tiposSinConceptos(productos)).toEqual(['bien']);
    expect(avisoSinConceptos('bien', true)).toBe(
      'No hay conceptos de ingreso para bienes. Si tiene alguno inactivo, reactívelo; si no, cree uno. Después vuelva a esta venta.',
    );
    expect(avisoSinConceptos('servicio', false)).toContain('Pida a la persona que administra la empresa');
  });
});
