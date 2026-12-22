import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  RepositorioDeCondiciones,
  RepositorioDeRelaciones,
  RepositorioDeTrabajadores,
} from '../../aplicacion/puertos/repositorios-de-trabajadores.js';
import type { Condicion, CondicionId } from '../../dominio/condicion.js';
import type { RelacionId, RelacionLaboral, UbicacionDeRelacion } from '../../dominio/relacion-laboral.js';
import type { Trabajador, TrabajadorId } from '../../dominio/trabajador.js';
import { borrarSinPerderLaCausa } from './borrado-con-referencias.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';
import { mapeadorDeCondicion, mapeadorDeRelacion, mapeadorDeTrabajador } from './trabajadores.mapeadores.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Las tablas tienen seguridad por empresa y alcance (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeTrabajadoresDrizzle implements RepositorioDeTrabajadores {
  async buscar(id: TrabajadorId): Promise<Trabajador | null> {
    const [fila] = await transaccionEnCurso().select().from(trabajadores).where(eq(trabajadores.id, id.valor));
    return fila ? mapeadorDeTrabajador.aEntidad(fila) : null;
  }

  async agregar(trabajador: Trabajador): Promise<void> {
    await transaccionEnCurso().insert(trabajadores).values(mapeadorDeTrabajador.aFilaNueva(trabajador));
  }

  async guardar(trabajador: Trabajador): Promise<void> {
    await transaccionEnCurso()
      .update(trabajadores)
      .set(mapeadorDeTrabajador.aCambios(trabajador))
      .where(eq(trabajadores.id, trabajador.id.valor));
  }

  async eliminar(trabajador: Trabajador): Promise<void> {
    await borrarSinPerderLaCausa(() =>
      transaccionEnCurso().delete(trabajadores).where(eq(trabajadores.id, trabajador.id.valor)),
    );
  }
}

export class RepositorioDeRelacionesDrizzle implements RepositorioDeRelaciones {
  async buscar(id: RelacionId): Promise<RelacionLaboral | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(relacionesLaborales)
      .where(eq(relacionesLaborales.id, id.valor));
    return fila ? mapeadorDeRelacion.aEntidad(fila) : null;
  }

  async vigenteDe(trabajadorId: string): Promise<RelacionLaboral | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(relacionesLaborales)
      .where(and(eq(relacionesLaborales.trabajadorId, trabajadorId), isNull(relacionesLaborales.fechaDeFin)));
    return fila ? mapeadorDeRelacion.aEntidad(fila) : null;
  }

  async ultimaDe(trabajadorId: string): Promise<RelacionLaboral | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(relacionesLaborales)
      .where(eq(relacionesLaborales.trabajadorId, trabajadorId))
      .orderBy(desc(relacionesLaborales.fechaDeInicio))
      .limit(1);
    return fila ? mapeadorDeRelacion.aEntidad(fila) : null;
  }

  async agregar(relacion: RelacionLaboral): Promise<void> {
    await transaccionEnCurso().insert(relacionesLaborales).values(mapeadorDeRelacion.aFila(relacion));
  }

  async guardar(relacion: RelacionLaboral): Promise<void> {
    const { id: _id, empresaId: _empresaId, ...cambios } = mapeadorDeRelacion.aFila(relacion);
    await transaccionEnCurso()
      .update(relacionesLaborales)
      .set(cambios)
      .where(eq(relacionesLaborales.id, relacion.id.valor));
  }

  async ubicarNovedadesDe(trabajadorId: string, liquidaFuera: boolean): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select planilla.ubicar_novedades_de_descuentos(${trabajadorId}::uuid, ${liquidaFuera}::boolean)`,
    );
  }

  async hayNovedadesDeDescuentosPendientes(trabajadorId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(
      sql`select planilla.hay_novedades_de_descuentos_pendientes(${trabajadorId}::uuid) as hay`,
    );
    return rows[0]?.hay === true;
  }

  async ubicarTodasDe(trabajadorId: string, ubicacion: UbicacionDeRelacion): Promise<void> {
    await transaccionEnCurso()
      .update(relacionesLaborales)
      .set({ localidadId: ubicacion.localidadId, grupoDePagoId: ubicacion.grupoDePagoId })
      .where(eq(relacionesLaborales.trabajadorId, trabajadorId));
    await transaccionEnCurso().execute(
      sql`select planilla.ubicar_descuentos_de(${trabajadorId}::uuid, ${ubicacion.localidadId}::uuid, ${ubicacion.grupoDePagoId}::uuid)`,
    );
    await transaccionEnCurso().execute(
      sql`select planilla.ubicar_protecciones_de(${trabajadorId}::uuid, ${ubicacion.localidadId}::uuid, ${ubicacion.grupoDePagoId}::uuid)`,
    );
    await transaccionEnCurso()
      .update(saldosIniciales)
      .set({ localidadId: ubicacion.localidadId, grupoDePagoId: ubicacion.grupoDePagoId })
      .where(eq(saldosIniciales.trabajadorId, trabajadorId));
  }

  async eliminarTodasDe(trabajadorId: string): Promise<void> {
    await borrarSinPerderLaCausa(() =>
      transaccionEnCurso().delete(relacionesLaborales).where(eq(relacionesLaborales.trabajadorId, trabajadorId)),
    );
  }
}

export class RepositorioDeCondicionesDrizzle implements RepositorioDeCondiciones {
  async buscar(id: CondicionId): Promise<Condicion | null> {
    const [fila] = await transaccionEnCurso().select().from(condiciones).where(eq(condiciones.id, id.valor));
    return fila ? this.conConceptos(fila) : null;
  }

  async vigenteDe(relacionId: string): Promise<Condicion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(condiciones)
      .where(and(eq(condiciones.relacionId, relacionId), isNull(condiciones.vigenteHasta)));
    return fila ? this.conConceptos(fila) : null;
  }

  async ultimaDe(relacionId: string): Promise<Condicion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(condiciones)
      .where(eq(condiciones.relacionId, relacionId))
      .orderBy(desc(condiciones.vigenteDesde))
      .limit(1);
    return fila ? this.conConceptos(fila) : null;
  }

  async anteriorA(condicion: Condicion): Promise<Condicion | null> {
    const { relacionId, vigenteDesde } = condicion.instantanea();
    const [fila] = await transaccionEnCurso()
      .select()
      .from(condiciones)
      .where(and(eq(condiciones.relacionId, relacionId), sql`${condiciones.vigenteDesde} < ${vigenteDesde}`))
      .orderBy(desc(condiciones.vigenteDesde))
      .limit(1);
    return fila ? this.conConceptos(fila) : null;
  }

  async haySiguienteA(condicion: Condicion): Promise<boolean> {
    const { relacionId, vigenteDesde } = condicion.instantanea();
    const filas = await transaccionEnCurso()
      .select({ id: condiciones.id })
      .from(condiciones)
      .where(and(eq(condiciones.relacionId, relacionId), gt(condiciones.vigenteDesde, vigenteDesde)))
      .orderBy(asc(condiciones.vigenteDesde))
      .limit(1);
    return filas.length > 0;
  }

  async agregar(condicion: Condicion): Promise<void> {
    await transaccionEnCurso().insert(condiciones).values(mapeadorDeCondicion.aFila(condicion));
    await this.escribirConceptos(condicion);
  }

  async guardar(condicion: Condicion): Promise<void> {
    const { id: _id, empresaId: _empresaId, ...cambios } = mapeadorDeCondicion.aFila(condicion);
    await transaccionEnCurso().update(condiciones).set(cambios).where(eq(condiciones.id, condicion.id.valor));
    await transaccionEnCurso()
      .delete(conceptosDeCondicion)
      .where(eq(conceptosDeCondicion.condicionId, condicion.id.valor));
    await this.escribirConceptos(condicion);
  }

  async guardarVigencia(condicion: Condicion): Promise<void> {
    await transaccionEnCurso()
      .update(condiciones)
      .set({ vigenteHasta: condicion.instantanea().vigenteHasta })
      .where(eq(condiciones.id, condicion.id.valor));
  }

  async guardarEnvioADgt(condicion: Condicion): Promise<void> {
    await transaccionEnCurso()
      .update(condiciones)
      .set({ fechaDeEnvioADgt: condicion.instantanea().fechaDeEnvioADgt })
      .where(eq(condiciones.id, condicion.id.valor));
  }

  async eliminar(condicion: Condicion): Promise<void> {
    await transaccionEnCurso().delete(condiciones).where(eq(condiciones.id, condicion.id.valor));
  }

  async eliminarTodasDe(trabajadorId: string): Promise<void> {
    const relaciones = transaccionEnCurso()
      .select({ id: relacionesLaborales.id })
      .from(relacionesLaborales)
      .where(eq(relacionesLaborales.trabajadorId, trabajadorId));
    await borrarSinPerderLaCausa(() =>
      transaccionEnCurso()
        .delete(condiciones)
        .where(sql`${condiciones.relacionId} in (${relaciones})`),
    );
  }

  private async conConceptos(fila: typeof condiciones.$inferSelect): Promise<Condicion> {
    const conceptos = await transaccionEnCurso()
      .select()
      .from(conceptosDeCondicion)
      .where(eq(conceptosDeCondicion.condicionId, fila.id));
    return mapeadorDeCondicion.aEntidad(fila, conceptos);
  }

  private async escribirConceptos(condicion: Condicion): Promise<void> {
    const filas = mapeadorDeCondicion.aFilasDeConceptos(condicion);
    if (filas.length > 0) await transaccionEnCurso().insert(conceptosDeCondicion).values(filas);
  }
}
