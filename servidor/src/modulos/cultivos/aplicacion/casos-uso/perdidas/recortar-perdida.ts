import type { PerdidaDto, VistaDePerdidas } from '../../dto/perdida.dto.js';

/** La pérdida como la ve quien mira: sin `cultivos.costos.ver` no hay monto (`diseno-cultivos.md` §10.1). */
export function perdidaParaVer(dto: PerdidaDto, vista: VistaDePerdidas): PerdidaDto {
  return vista.verCostos ? dto : { ...dto, monto: null };
}
