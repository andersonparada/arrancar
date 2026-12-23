export const AVISO_DE_OBRA_EN_USO =
  'Parte de este costo es de una obra que ya está en uso. Se guarda, pero su contador debe hacer la partida.';

/**
 * Lo que se le dice a quien registra un costo adicional o una rebaja cuando una obra ya no lo recibe (B-P3 de
 * CT-INV-b). `ajusteDeLoSalido` en `null` significa que Contabilidad está apagada: no hay partida que hacer.
 */
export function avisosDeObraEnUso(cambio: {
  obrasEnUso?: readonly string[];
  ajusteDeLoSalido?: string | null;
}): string[] {
  return cambio.obrasEnUso?.length && cambio.ajusteDeLoSalido ? [AVISO_DE_OBRA_EN_USO] : [];
}
