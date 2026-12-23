import { describe, expect, it } from 'vitest';
import type { Producto } from '../../servicios/productos.api';
import { bienesPorVincular, productosQueDescargan, resumenDeVenderSinControl } from './cambio-de-existencia';

const producto = (nombre: string, tipo: Producto['tipo'], activo = true) => ({ nombre, tipo, activo }) as Producto;
const lista = [
  producto('Queso', 'articulo'),
  producto('Almuerzo', 'platillo'),
  producto('Leña', 'bien_sin_existencia'),
  producto('Viejo', 'articulo', false),
  producto('Corte', 'servicio'),
];

describe('cambios de control de existencias', () => {
  it('toma los activos de cada caso, por nombre', () => {
    expect(productosQueDescargan(lista).map((p) => p.nombre)).toEqual(['Almuerzo', 'Queso']);
    expect(bienesPorVincular(lista).map((p) => p.nombre)).toEqual(['Leña']);
  });

  it('resume lo que va a pasar y el tope', () => {
    expect(resumenDeVenderSinControl(0)).toContain('al menos un producto');
    expect(resumenDeVenderSinControl(1)).toContain('1 producto pasará');
    expect(resumenDeVenderSinControl(501)).toContain('máximo 500');
  });
});
