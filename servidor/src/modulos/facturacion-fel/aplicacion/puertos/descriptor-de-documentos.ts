import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface DescriptorDeDocumentos {
  /** Los de ese recurso que quien mira ve, con su nombre; `null` si ningún módulo activo responde por él. */
  describir(
    operador: Operador,
    recurso: string,
    documentoIds: string[],
  ): Promise<{ documentoId: string; referencia: string }[] | null>;
}
