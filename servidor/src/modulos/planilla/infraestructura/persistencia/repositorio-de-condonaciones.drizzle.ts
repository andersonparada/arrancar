import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeCondonaciones } from '../../aplicacion/puertos/puertos-de-condonaciones.js';
import type { CondonacionGuardada, CondonacionRegistrada } from '../../dominio/condonacion.js';
import { condonaciones } from './condonaciones.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';

const aCondonacion = (fila: typeof condonaciones.$inferSelect): CondonacionGuardada => ({
  id: fila.id,
  descuentoId: fila.descuentoId,
  origen: fila.origen,
  fecha: fila.fecha,
  montoCentavos: fila.monto === null ? null : aCentavos(fila.monto),
  motivo: fila.motivo,
  tratamiento: fila.tratamiento,
  novedadId: fila.novedadId,
  estado: fila.estado,
  registradaPor: fila.creadoPor,
});

type Fila = typeof condonaciones.$inferSelect;

function anulacionDe({ fechaDeAnulacion, motivoDeAnulacion, anuladaEn }: Fila, por: string | null) {
  if (fechaDeAnulacion === null || motivoDeAnulacion === null || anuladaEn === null) return null;
  return { fecha: fechaDeAnulacion, motivo: motivoDeAnulacion, por, en: anuladaEn.toISOString() };
}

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

  async bloquear(descuentoId: string, condonacionId: string): Promise<CondonacionGuardada | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(condonaciones)
      .where(and(eq(condonaciones.id, condonacionId), eq(condonaciones.descuentoId, descuentoId)))
      .for('update');
    return fila ? aCondonacion(fila) : null;
  }

  async anular(condonacionId: string, anulacion: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(condonaciones)
      .set({ estado: 'anulada', fechaDeAnulacion: anulacion.fecha, motivoDeAnulacion: anulacion.motivo })
      .where(eq(condonaciones.id, condonacionId));
  }

  async listarDe(descuentoId: string): Promise<CondonacionGuardada[]> {
    const filas = await transaccionEnCurso()
      .select({ fila: condonaciones, nombres: usuarios.nombres, apellidos: usuarios.apellidos })
      .from(condonaciones)
      .leftJoin(usuarios, eq(usuarios.id, condonaciones.anuladaPor))
      .where(eq(condonaciones.descuentoId, descuentoId))
      .orderBy(asc(condonaciones.creadoEn));
    return filas.map(({ fila, nombres, apellidos }) => ({
      ...aCondonacion(fila),
      anulacion: anulacionDe(fila, nombres === null ? null : `${nombres} ${apellidos}`),
    }));
  }

  async hayDe(descuentoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: condonaciones.id })
      .from(condonaciones)
      .where(and(eq(condonaciones.descuentoId, descuentoId), eq(condonaciones.estado, 'vigente')))
      .limit(1);
    return fila !== undefined;
  }

  async hayPosteriorA(descuentoId: string, abonoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(sql`
      select exists(
        select 1 from planilla.condonaciones c
          join planilla.abonos_y_reintegros a on a.descuento_id = c.descuento_id and a.empresa_id = c.empresa_id
         where c.descuento_id = ${descuentoId}::uuid and a.id = ${abonoId}::uuid and c.creado_en > a.creado_en and c.estado = 'vigente') as hay`);
    return rows[0]?.hay === true;
  }
}
