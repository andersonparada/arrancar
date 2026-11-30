import { z } from 'zod';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { decimalObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { DIAS_MAXIMOS_DE_CREDITO, type CambioDeCondiciones } from '../dominio/condiciones-de-credito.js';

export const esquemaParamsDeCliente = z.object({ clienteId: z.uuid() });

const MENSAJE_DE_DIAS = `Los días de crédito son un número entero de 0 a ${DIAS_MAXIMOS_DE_CREDITO}, o vacío para el plazo por omisión.`;

/**
 * Lo que se cambia de las condiciones de un cliente. Un campo ausente se queda como estaba; `diasDeCredito` en `null`
 * vuelve al plazo por omisión (y `0` es contado) y `limiteDeCredito` en `null` quita el límite. El límite viaja como
 * texto con dos decimales.
 */
export const esquemaCambioDeCondiciones = z.object({
  diasDeCredito: z
    .number({ error: MENSAJE_DE_DIAS })
    .int({ error: MENSAJE_DE_DIAS })
    .min(0, { error: MENSAJE_DE_DIAS })
    .max(DIAS_MAXIMOS_DE_CREDITO, { error: MENSAJE_DE_DIAS })
    .nullable()
    .optional(),
  limiteDeCredito: decimalObligatorio(2).nullable().optional(),
});

export type ParamsDeCliente = z.infer<typeof esquemaParamsDeCliente>;
export type CambioDeCondicionesSolicitado = z.output<typeof esquemaCambioDeCondiciones>;

/** Del cuerpo de la petición al cambio del dominio (el límite en centavos). */
export function cambioDeCondicionesDe({
  diasDeCredito,
  limiteDeCredito,
}: CambioDeCondicionesSolicitado): CambioDeCondiciones {
  return {
    ...(diasDeCredito !== undefined && { diasDeCredito }),
    ...(limiteDeCredito !== undefined && {
      limiteCentavos: limiteDeCredito === null ? null : aCentavos(limiteDeCredito),
    }),
  };
}
