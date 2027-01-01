import { describe, expect, it } from 'vitest';
import { aDiezmilesimas } from '../../dominio/cantidades.js';
import { SIN_FACTURAR } from '../../dominio/cotejo.js';
import { cerradaAlCerrar } from '../../dominio/lo-recibido.js';
import { lineaConRecibido, type LineaLeida } from './avance.js';

const leida = { linea: { cantidad: '2000', cantidadCerrada: '0' }, unidadNombre: null } as unknown as LineaLeida;
const facturado = { ...SIN_FACTURAR, cantidad: aDiezmilesimas('1200') };
const conNota = (notas: Partial<typeof SIN_FACTURAR>) =>
  lineaConRecibido(leida, aDiezmilesimas('1200'), { ...facturado, ...notas });

describe('lo pendiente que muestra la ficha con entrega parcial', () => {
  it('lo devuelto sin reposición se resta una sola vez, y al cerrar se cierra eso', () => {
    const linea = conNota({ devueltaSinReposicion: aDiezmilesimas('100') });

    expect([Number(linea.recibida), Number(linea.pendiente)]).toEqual([1200, 800]);
    expect(Number(cerradaAlCerrar(linea))).toBe(800);
  });

  it('con reposición vuelve a quedar pendiente', () => {
    const linea = conNota({ devueltaConReposicion: aDiezmilesimas('100') });

    expect([Number(linea.recibida), Number(linea.pendiente)]).toEqual([1100, 900]);
  });
});
