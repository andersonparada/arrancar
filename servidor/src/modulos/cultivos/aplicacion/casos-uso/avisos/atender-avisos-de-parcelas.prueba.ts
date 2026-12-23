import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { TierraSembrada } from '../../../dominio/tierra-sembrada.js';
import type { OcupacionDeParcelas } from '../../puertos/siembras.js';
import { AtenderAvisosDeParcelas } from './atender-avisos-de-parcelas.js';

const operador = operadorDePrueba();

function avisos(tomados: string[][]) {
  const ocupacion: OcupacionDeParcelas = {
    abiertasDe: async () => [],
    plantacionesVigentesDe: async () => [],
    plantacionesOcupantesDe: async () => [],
    usosEnHistorial: async () => 0,
  };
  return new AtenderAvisosDeParcelas({
    ocupacion,
    parcelas: {
      enFecha: async () => {
        throw new Error('no se usa');
      },
    },
    candados: { tomar: async (ids) => void tomados.push([...ids]) },
    tierra: { de: async () => new TierraSembrada([]) },
    superficies: { paraMostrar: async (_operador, centesimas) => String(centesimas) },
  });
}

describe('avisos de Parcelas', () => {
  it('cada aviso toma el candado de la parcela antes de mirar su ocupación', async () => {
    const tomados: string[][] = [];
    const atender = avisos(tomados);

    await atender.porInactivar(operador, { parcelaId: 'p1', fecha: '2026-01-01' });
    await atender.porEliminar(operador, { parcelaId: 'p2' });
    await atender.usoPorCerrar(operador, { parcelaId: 'p3', uso: 'cultivo_anual', hasta: '2026-01-01' });
    await atender.superficiePorCambiar(operador, { parcelaId: 'p4', desde: '2026-01-01', superficieUtilM2: '10' });

    expect(tomados).toEqual([['p1'], ['p2'], ['p3'], ['p4']]);
  });
});
