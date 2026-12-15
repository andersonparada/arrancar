import { bitacoraSuperacceso } from '../../../core/bitacora/infraestructura/persistencia/bitacora.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BitacoraDeCifras, EntradaDeCifraAgregada } from '../../aplicacion/puertos/bitacora-de-cifras.js';

/** Acción de la bitácora de superacceso para toda cifra de la ley que soporte agrega. */
export const ACCION_DE_CIFRA_AGREGADA = 'planilla.parametro_agregado';

/** Escribe en `core.bitacora_superacceso` con la transacción del caso de uso: sin empresa, porque las cifras son de la instalación. */
export class BitacoraDeCifrasDrizzle implements BitacoraDeCifras {
  async registrarAgregada({ usuarioId, detalle }: EntradaDeCifraAgregada): Promise<void> {
    await transaccionEnCurso()
      .insert(bitacoraSuperacceso)
      .values({ usuarioId, empresaId: null, accion: ACCION_DE_CIFRA_AGREGADA, detalle });
  }
}
