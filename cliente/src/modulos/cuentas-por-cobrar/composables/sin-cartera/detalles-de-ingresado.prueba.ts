import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { detallesDeFicha } from '../detalles-de-documento';
import { documentoDePrueba } from '../documentos-por-cobrar.soporte';

describe('la ficha de lo ingresado desde «Por cobrar sin cartera»', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const etiquetas = (ingresadoEl: string | null) =>
    detallesDeFicha(documentoDePrueba({ ingresadoEl })).filter((d) => d.etiqueta === 'Ingresado a la cartera');

  it('dice el día en que entró', () => {
    expect(etiquetas('2027-01-05')).toEqual([{ etiqueta: 'Ingresado a la cartera', valor: 'el 05/01/2027' }]);
  });

  it('no lo dice en los demás', () => {
    expect(etiquetas(null)).toEqual([]);
  });
});
