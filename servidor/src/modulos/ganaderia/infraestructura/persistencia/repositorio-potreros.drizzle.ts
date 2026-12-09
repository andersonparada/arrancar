import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioPotreros } from '../../aplicacion/puertos/repositorio-potreros.js';
import { potreros } from './potreros.tablas.js';

/** La tabla tiene seguridad por empresa y por finca (RLS): la empresa sale de la transacción. */
export class RepositorioPotrerosDrizzle implements RepositorioPotreros {
  async guardar({ parcelaId, localidadId, datos }: Parameters<RepositorioPotreros['guardar']>[0]): Promise<void> {
    const valores = { ...datos, localidadId };
    await transaccionEnCurso()
      .insert(potreros)
      .values({ ...valores, parcelaId, empresaId: deLaTransaccion.empresa() })
      .onConflictDoUpdate({
        target: [potreros.parcelaId, potreros.empresaId],
        set: { ...valores, actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() },
      });
  }
}
