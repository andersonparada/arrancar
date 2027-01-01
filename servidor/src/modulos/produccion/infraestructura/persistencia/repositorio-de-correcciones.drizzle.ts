import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  Aprobacion,
  CorreccionPorAgregar,
  RepositorioDeCorrecciones,
  Resolucion,
} from '../../aplicacion/puertos/repositorio-de-correcciones.js';
import type { EstadoDeCorreccion } from '../../dominio/correccion.js';
import { correccionesDonde } from './correcciones-guardadas.consulta.js';
import { correccionesDePeso, productosDeCorreccion } from './correcciones.tablas.js';
import { loteCorregible } from './lote-corregible.consulta.js';

const conId = (id: string) => eq(correccionesDePeso.id, id);

export class RepositorioDeCorreccionesDrizzle implements RepositorioDeCorrecciones {
  lote(ordenId: string, opciones?: { bloquear: boolean }) {
    return loteCorregible(ordenId, opciones?.bloquear ?? false);
  }

  async bloquearClave(empresaId: string, clave: string): Promise<void> {
    const llave = `produccion.correccion:${empresaId}:${clave}`;
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(${llave}, 0))`);
  }

  async porClave(clave: string) {
    const [correccion] = await correccionesDonde(sql`c.clave_de_captura = ${clave}`);
    return correccion ?? null;
  }

  async pendienteDelLote(ordenId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: correccionesDePeso.id, numero: correccionesDePeso.numero })
      .from(correccionesDePeso)
      .where(and(eq(correccionesDePeso.ordenId, ordenId), eq(correccionesDePeso.estado, 'pedida')));
    return fila ?? null;
  }

  async agregar({ renglones, ...correccion }: CorreccionPorAgregar): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.insert(correccionesDePeso).values(correccion);
    const { id: correccionId, empresaId } = correccion;
    await transaccion
      .insert(productosDeCorreccion)
      .values(renglones.map((renglon) => ({ ...renglon, correccionId, empresaId })));
  }

  async buscar(id: string, opciones?: { bloquear: boolean }) {
    if (opciones?.bloquear) {
      await transaccionEnCurso().select().from(correccionesDePeso).where(conId(id)).for('no key update');
    }
    const [correccion] = await correccionesDonde(sql`c.id = ${id}`);
    return correccion ?? null;
  }

  listar({ estado, ordenId }: { estado?: EstadoDeCorreccion; ordenId?: string }) {
    const deEstado = estado ? sql`c.estado = ${estado}` : sql`true`;
    const deLote = ordenId ? sql`c.orden_id = ${ordenId}` : sql`true`;
    return correccionesDonde(sql`${deEstado} and ${deLote}`);
  }

  async ponerBoleta(id: string, boletaArchivoId: string): Promise<void> {
    await transaccionEnCurso().update(correccionesDePeso).set({ boletaArchivoId }).where(conId(id));
  }

  async aprobar(id: string, aprobacion: Aprobacion): Promise<void> {
    const { fecha, documentoId, usuarioId, motivo, renglones, ...marcas } = aprobacion;
    const transaccion = transaccionEnCurso();
    for (const { productoDeOrdenId, cantidadAnterior, diferenciaEnBase, ...renglon } of renglones) {
      const deEste = eq(productosDeCorreccion.productoDeOrdenId, productoDeOrdenId);
      const actualizados = await transaccion
        .update(productosDeCorreccion)
        .set(renglon)
        .where(and(eq(productosDeCorreccion.correccionId, id), deEste));
      if (actualizados.rowCount === 0)
        await this.agregarSinCambioDePeso(id, { productoDeOrdenId, cantidadAnterior, diferenciaEnBase, ...renglon });
    }
    await transaccion
      .update(correccionesDePeso)
      .set({
        ...{ estado: 'aprobada', fechaDeAplicacion: fecha, documentoDeInventarioId: documentoId },
        ...{ resueltaPor: usuarioId, resueltaEn: sql`clock_timestamp()`, motivoDeResolucion: motivo },
        ...marcas,
      })
      .where(conId(id));
  }

  /** Los productos que solo cambian de costo no se pidieron: se anotan al aprobar, con su misma cantidad. */
  private async agregarSinCambioDePeso(correccionId: string, renglon: Aprobacion['renglones'][number]) {
    const transaccion = transaccionEnCurso();
    const [correccion] = await transaccion
      .select({ empresaId: correccionesDePeso.empresaId })
      .from(correccionesDePeso)
      .where(conId(correccionId));
    const cantidadCorrecta = renglon.cantidadAnterior;
    await transaccion
      .insert(productosDeCorreccion)
      .values({ ...renglon, cantidadCorrecta, correccionId, empresaId: correccion!.empresaId });
  }

  async rechazar(id: string, { usuarioId, motivo }: Resolucion): Promise<void> {
    await transaccionEnCurso()
      .update(correccionesDePeso)
      .set({ estado: 'rechazada', resueltaPor: usuarioId, resueltaEn: new Date(), motivoDeResolucion: motivo })
      .where(conId(id));
  }

  async anular(id: string, { usuarioId, motivo, fecha }: Resolucion): Promise<void> {
    await transaccionEnCurso()
      .update(correccionesDePeso)
      .set({
        ...{ estado: 'anulada', fechaDeAnulacion: fecha, anuladoEn: new Date() },
        ...{ anuladoPor: usuarioId, motivoDeAnulacion: motivo },
      })
      .where(conId(id));
  }

  async cambiosVigentesDelLote(ordenId: string) {
    const { rows } = await transaccionEnCurso().execute<{ tipo: 'puesta' | 'correccion'; id: string }>(sql`
      select 'puesta' as tipo, id, creado_en as momento from produccion.actualizaciones_de_costo
       where orden_id = ${ordenId} and estado = 'vigente'
      union all
      select 'correccion', id, resuelta_en from produccion.correcciones_de_peso
       where orden_id = ${ordenId} and estado = 'aprobada'
       order by momento desc, id desc`);
    return rows.map(({ tipo, id }) => ({ tipo, id }));
  }
}
