import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Intervencion, RegistroDeIntervinientes } from '../../aplicacion/puertos/puertos-de-planillas.js';
import { intervinientesDePlanilla } from './intervinientes-de-planilla.tablas.js';

/** Anota quién tocó la planilla; la empresa es la de la transacción y lo repetido no se vuelve a anotar. */
export class RegistroDeIntervinientesDrizzle implements RegistroDeIntervinientes {
  async anotar(intervenciones: Intervencion[]): Promise<void> {
    if (intervenciones.length === 0) return;
    await transaccionEnCurso()
      .insert(intervinientesDePlanilla)
      .values(intervenciones.map((fila) => ({ ...fila, empresaId: deLaTransaccion.empresa() })))
      .onConflictDoNothing();
  }
}
