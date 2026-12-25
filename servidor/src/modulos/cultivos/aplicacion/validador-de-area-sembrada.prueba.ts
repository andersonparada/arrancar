import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { CicloInvalido } from '../dominio/errores-de-ciclos.js';
import { TierraSembrada } from '../dominio/tierra-sembrada.js';
import type { CicloParaAsociar, ParcelaEnFecha } from './puertos/siembras.js';
import { ValidadorDeAreaSembrada, type PedidoDeArea } from './validador-de-area-sembrada.js';
import { ParcelaSinSuperficieUtil } from '../dominio/errores-de-ciclos.js';

const operador = operadorDePrueba();
const parcelaMedida = (cambios: Partial<ParcelaEnFecha> = {}): ParcelaEnFecha => ({
  codigo: 'P-1',
  nombre: 'P',
  localidadId: 'loc',
  activa: true,
  superficieUtilCentesimas: 1_000_000,
  uso: 'cultivo_anual',
  ...cambios,
});
const principal = (cambios: Partial<CicloParaAsociar> = {}): CicloParaAsociar => ({
  localidadId: 'loc',
  cultivoId: 'otro',
  abierto: true,
  asociadoACicloId: null,
  parcelas: [{ parcelaId: 'p1', areaCentesimas: 500_000 }],
  ...cambios,
});

function validador(parcela: ParcelaEnFecha, ciclo: CicloParaAsociar | null) {
  const tierra = new TierraSembrada([]);
  return new ValidadorDeAreaSembrada({
    parcelas: { enFecha: async () => parcela },
    candados: { tomar: async () => {} },
    tierra: { conAncestros: async (_operador, { parcelaIds }) => parcelaIds, de: async () => tierra },
    superficies: { paraMostrar: async (_operador, centesimas) => String(centesimas) },
    referencias: { ciclo: async () => ciclo },
  });
}

const pedido = (area: number, parcelaId = 'p1'): PedidoDeArea => ({
  localidadId: 'loc',
  clase: 'anual',
  rango: { desde: '2026-05-01', hasta: null },
  asociadoACicloId: 'principal',
  parcelas: [{ parcelaId, areaCentesimas: area }],
  excluirCicloId: null,
});

describe('ciclo asociado en el validador del área', () => {
  it('cabe si va sobre una parcela del principal y no pasa su área', async () => {
    await expect(validador(parcelaMedida(), principal()).validar(operador, pedido(500_000))).resolves.toBeUndefined();
  });

  it('no pasa del área del principal', async () => {
    await expect(validador(parcelaMedida(), principal()).validar(operador, pedido(500_001))).rejects.toThrow(
      CicloInvalido,
    );
  });

  it('exige que la parcela sea del principal', async () => {
    await expect(validador(parcelaMedida(), principal()).validar(operador, pedido(1, 'p2'))).rejects.toThrow(
      CicloInvalido,
    );
  });

  it('exige que la parcela esté medida', async () => {
    const sinMedir = parcelaMedida({ superficieUtilCentesimas: null });
    await expect(validador(sinMedir, principal()).validar(operador, pedido(1))).rejects.toThrow(
      ParcelaSinSuperficieUtil,
    );
    await expect(validador(sinMedir, principal()).validar(operador, pedido(1))).rejects.toThrow(
      'no tiene superficie útil medida en esa fecha (01/05/2026)',
    );
  });
});
