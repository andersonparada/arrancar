import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeCondonaciones } from '../../aplicacion/puertos/puertos-de-condonaciones.js';
import type { CondonacionRegistrada } from '../../dominio/condonacion.js';
import { condonaciones } from './condonaciones.tablas.js';

/** Las condonaciones solo se agregan; la seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export class RepositorioDeCondonacionesDrizzle implements RepositorioDeCondonaciones {
  async agregar(
    condonacion: CondonacionRegistrada,
    ubicacion: Parameters<RepositorioDeCondonaciones['agregar']>[1],
  ): Promise<void> {
    const { montoCentavos, ...datos } = condonacion;
    const { empresaId, localidadId, grupoDePagoId } = ubicacion;
    await transaccionEnCurso()
      .insert(condonaciones)
      .values({
        ...datos,
        empresaId,
        localidadId,
        grupoDePagoId,
        monto: montoCentavos === null ? null : deCentavos(montoCentavos),
        saldoDesconocido: montoCentavos === null,
      });
  }
}
