import { describe, expect, it } from 'vitest';
import type { ProductoDelMostrador } from '../../servicios/mostrador.api';
import { catalogoDe } from '../existencias-del-mostrador';
import { conceptoQueImpide, problemaDeConcepto } from './concepto-de-los-renglones';
import { lineaVacia } from './edicion-de-factura';

const producto = (id: string, nombre: string, conceptoDeIngresoId?: string | null) =>
  ({ id, nombre, conceptoDeIngresoId }) as ProductoDelMostrador;
const catalogo = catalogoDe([producto('a', 'Foco', null), producto('b', 'Cemento', 'c'), producto('d', 'Cal')]);
const renglon = (productoId: string) => ({ ...lineaVacia(1), productoId });

describe('el concepto de ingreso de los renglones', () => {
  it('nombra el producto que no lo tiene', () => {
    expect(problemaDeConcepto([renglon('b'), renglon('a')], catalogo)).toContain('«Foco»');
  });

  it('no estorba si lo tiene, si el servidor no lo manda o si no se ha elegido producto', () => {
    expect(problemaDeConcepto([renglon('b'), renglon('d'), lineaVacia(2)], catalogo)).toBeNull();
  });

  it('a quien no puede editar productos le dice que se lo pida al dueño', () => {
    const texto = problemaDeConcepto([renglon('a')], catalogo, false);

    expect(texto).toContain('pida al dueño');
    expect(texto).not.toContain('asígneselo en Productos.');
  });

  it('no impide registrar si puede ser de una venta ya anotada: primero se pregunta', () => {
    const problema = problemaDeConcepto([renglon('a')], catalogo, false);

    expect(conceptoQueImpide(problema, true)).toBeNull();
    expect(conceptoQueImpide(problema, false)).toBe(problema);
  });
});
