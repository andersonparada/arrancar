import { describe, expect, it } from 'vitest';
import type { LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import { avisoDeExcedida } from './errores-de-la-devolucion';

const linea = { porDevolver: '2.0000' } as LineaParaDevolver;

describe('el aviso de la cantidad mientras se escribe', () => {
  it('se compara en la misma medida: una de dos no sobra, tres sí', () => {
    expect(avisoDeExcedida(linea, 10_000)).toBeUndefined();
    expect(avisoDeExcedida(linea, 30_000)).toContain('Solo quedan 2');
  });
});
