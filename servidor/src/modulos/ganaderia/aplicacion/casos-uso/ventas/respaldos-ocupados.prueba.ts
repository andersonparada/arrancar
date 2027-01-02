import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Venta } from '../../../dominio/venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { exigirRespaldoLibre } from './respaldos-ocupados.js';

const venta = (id: string) =>
  ({ id: { valor: id }, instantanea: () => ({ localidadId: 'finca', numero: 3, anioDeNumero: 2027 }) }) as Venta;

const OTRA = '3f1c2a5e-8f0e-4c1a-9a61-0a6f5f2f7b11';
const candidato = { modulo: 'libro-de-ventas' as const, documentoId: 'factura' };

/** Dos ventas de la misma finca y un documento ya ligado a la otra; `loteDeLaNueva` dice si la que liga es de cabezas. */
function conLaFacturaOcupada(loteDeLaNueva: string | null) {
  return {
    repositorio: { respaldosUsados: async () => [{ ventaId: OTRA, ...candidato }], buscar: async () => venta(OTRA) },
    repositorioDeBajas: {
      vigentesDeLaVenta: async (id: string) => [
        { instantanea: () => ({ loteId: id === OTRA ? null : loteDeLaNueva }) },
      ],
    },
    documentosDeVenta: { facturasDe: async () => [] },
    modulos: { activosPara: async () => new Set(['cuentas-por-cobrar']) },
  } as unknown as DependenciasDeVentas;
}

const ligarOcupado = (loteDeLaNueva: string | null) =>
  exigirRespaldoLibre(conLaFacturaOcupada(loteDeLaNueva), operadorDePrueba(), { venta: venta('nueva'), candidato });

describe('el respaldo ocupado', () => {
  it('dos por arete de la misma finca se pueden juntar', async () => {
    await expect(ligarOcupado(null)).rejects.toThrow('regístrelas como una sola');
  });

  it('una por cabezas de lote y otra por arete no', async () => {
    await expect(ligarOcupado('lote')).rejects.toThrow('su propia venta de Ventas y cobros');
  });
});
