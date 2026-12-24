import type { AvisoDeCierre, VistaDeCierres } from '../../dto/cierre.dto.js';

/** Los avisos que dicen la cuenta de un contrato (arrendante, porcentaje y cantidades). */
const SOLO_PARA_QUIEN_VE_CONTRATOS: ReadonlySet<string> = new Set(['cuenta_de_la_renta', 'cosecha_repartida_por_area']);

/** Sin ver contratos la cuenta de la renta no sale en la propuesta ni en el resultado del cierre. */
export function avisosParaVer(avisos: readonly AvisoDeCierre[], vista: VistaDeCierres): AvisoDeCierre[] {
  if (vista.verContratos) return [...avisos];
  return avisos.filter((aviso) => !SOLO_PARA_QUIEN_VE_CONTRATOS.has(aviso.codigo));
}
