import type { CicloParaLaborDto } from '../../dto/catalogos.dto.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';

/** De cada parcela del ciclo, lo justo para elegirla. */
export function parcelasParaElegir(parcelas: CicloDto['parcelas']): CicloParaLaborDto['parcelas'] {
  return parcelas.map(({ parcelaId, parcelaCodigo, parcelaNombre, areaSembradaM2 }) => ({
    parcelaId,
    parcelaCodigo,
    parcelaNombre,
    areaSembradaM2,
  }));
}
