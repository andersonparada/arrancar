import { describe, expect, it } from 'vitest';
import { laboresConOtroDestino, type DestinoRepartido } from './destinos-al-aprobar.js';

const repartido = (cambios: Partial<DestinoRepartido> = {}): DestinoRepartido => ({
  labor: 'Cercos',
  destinoDeLaLabor: 'comun_del_campo',
  destino: 'produccion',
  moduloDeRubro: 'cultivos',
  ...cambios,
});

const sinModulo = { moduloDeRubro: null };

describe('el destino guardado frente al de la labor de hoy', () => {
  it('trabajo común: de Cultivos si está activo, y sin módulo si no', () => {
    expect(laboresConOtroDestino([repartido()], true)).toEqual([]);
    expect(laboresConOtroDestino([repartido(sinModulo)], true)).toEqual(['Cercos']);
    expect(laboresConOtroDestino([repartido()], false)).toEqual(['Cercos']);
    expect(laboresConOtroDestino([repartido(sinModulo)], false)).toEqual([]);
  });

  it('administración, ventas o producción: ese destino y sin módulo', () => {
    const deOficina = { ...sinModulo, destinoDeLaLabor: 'administracion' as const };
    expect(laboresConOtroDestino([repartido({ ...deOficina, destino: 'administracion' })], true)).toEqual([]);
    expect(laboresConOtroDestino([repartido({ ...deOficina, destino: 'ventas' })], true)).toEqual(['Cercos']);
  });

  it('sin destino solo se mira que no sea de Cultivos, y cada labor se nombra una vez', () => {
    const sinDestino = { destinoDeLaLabor: null, destino: 'ventas' as const };
    expect(laboresConOtroDestino([repartido({ ...sinDestino, ...sinModulo })], true)).toEqual([]);
    expect(laboresConOtroDestino([repartido(sinDestino), repartido(sinDestino)], true)).toEqual(['Cercos']);
  });
});
