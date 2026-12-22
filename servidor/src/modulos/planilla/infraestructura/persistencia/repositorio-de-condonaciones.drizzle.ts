import { eq, sql } from 'drizzle-orm';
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

  async hayDe(descuentoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: condonaciones.id })
      .from(condonaciones)
      .where(eq(condonaciones.descuentoId, descuentoId))
      .limit(1);
    return fila !== undefined;
  }

  async hayPosteriorA(descuentoId: string, abonoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(sql`
      select exists(
        select 1 from planilla.condonaciones c
          join planilla.abonos_y_reintegros a on a.descuento_id = c.descuento_id and a.empresa_id = c.empresa_id
         where c.descuento_id = ${descuentoId}::uuid and a.id = ${abonoId}::uuid and c.creado_en > a.creado_en) as hay`);
    return rows[0]?.hay === true;
  }
}
