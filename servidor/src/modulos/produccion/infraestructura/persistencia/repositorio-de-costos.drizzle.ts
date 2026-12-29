import { and, asc, desc, eq, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import type {
  ActualizacionNueva,
  DatosDeAnulacionDeActualizacion,
  DiferenciaRegistrada,
  LotePorActualizar,
  PedidoDeDiferencias,
  RepositorioDeCostos,
} from '../../aplicacion/puertos/repositorio-de-costos.js';
import { actualizacionesDeCosto, diferenciasDeCosto } from './costos.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { recetas } from './recetas.tablas.js';
import { versiones } from './versiones.tablas.js';

type Fila = Record<string, string | null>;

const aRegistrada = (f: Fila): DiferenciaRegistrada => ({
  diferenciaId: f.diferencia_id!,
  ordenId: f.orden_id!,
  movimientoId: f.movimiento_id!,
  articuloId: f.articulo_id!,
  tipoDeInventario: f.tipo_de_inventario!,
  documentoDeCostoId: f.documento_de_costo_id ?? null,
  fecha: f.fecha!,
  diferenciaCentavos: aCentavos(f.monto!),
  contrapartida: f.contrapartida as DiferenciaRegistrada['contrapartida'],
});

const lista = (ids: readonly string[]) => sql`${`{${ids.join(',')}}`}::uuid[]`;

const deLaActualizacion = {
  id: actualizacionesDeCosto.id,
  ordenId: actualizacionesDeCosto.ordenId,
  anio: ordenes.anio,
  numero: ordenes.numero,
  recetaNombre: recetas.nombre,
  fecha: actualizacionesDeCosto.fecha,
  monto: actualizacionesDeCosto.monto,
  estado: actualizacionesDeCosto.estado,
  documentoDeAjusteId: actualizacionesDeCosto.documentoDeAjusteId,
};

const consultaDeActualizaciones = () =>
  transaccionEnCurso()
    .select(deLaActualizacion)
    .from(actualizacionesDeCosto)
    .innerJoin(ordenes, eq(ordenes.id, actualizacionesDeCosto.ordenId))
    .innerJoin(versiones, eq(versiones.id, ordenes.versionId))
    .innerJoin(recetas, eq(recetas.id, versiones.recetaId));

const conCentavos = <T extends { monto: string }>({ monto, ...fila }: T) => ({
  ...fila,
  montoCentavos: aCentavos(monto),
});

export class RepositorioDeCostosDrizzle implements RepositorioDeCostos {
  async registrar({ movimientos: salidas, documentos, eventoId }: PedidoDeDiferencias) {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select diferencia_id, orden_id, movimiento_id, articulo_id, tipo_de_inventario, documento_de_costo_id,
             fecha::text as fecha, monto::text as monto, contrapartida
        from produccion.registrar_diferencias_de_costo(${lista(salidas)}, ${lista(documentos)}, ${eventoId}::uuid)`);
    return rows.map(aRegistrada);
  }

  async pendientes(hasta?: string) {
    const total = sql<string>`sum(${diferenciasDeCosto.monto})`;
    const filas = await transaccionEnCurso()
      .select({
        ...{ ordenId: ordenes.id, anio: ordenes.anio, numero: ordenes.numero, recetaNombre: recetas.nombre },
        monto: total,
      })
      .from(diferenciasDeCosto)
      .innerJoin(ordenes, eq(ordenes.id, diferenciasDeCosto.ordenId))
      .innerJoin(versiones, eq(versiones.id, ordenes.versionId))
      .innerJoin(recetas, eq(recetas.id, versiones.recetaId))
      .where(
        and(
          isNull(diferenciasDeCosto.actualizacionId),
          eq(ordenes.estado, 'terminada'),
          hasta ? lte(diferenciasDeCosto.fecha, hasta) : undefined,
        ),
      )
      .groupBy(ordenes.id, recetas.nombre)
      .having(ne(total, sql`0`))
      .orderBy(asc(ordenes.anio), asc(ordenes.numero));
    return filas.map(conCentavos);
  }

  /** `no key update`: anotar una diferencia toma `key share` sobre el lote y no debe quedar esperando. */
  async bloquear(ordenId: string): Promise<LotePorActualizar | null> {
    const transaccion = transaccionEnCurso();
    const [orden] = await transaccion.select().from(ordenes).where(eq(ordenes.id, ordenId)).for('no key update');
    if (!orden || orden.estado !== 'terminada' || !orden.documentoDeEntradaId) return null;
    const [entrada] = await transaccion
      .select({ id: movimientos.id })
      .from(movimientos)
      .where(eq(movimientos.documentoId, orden.documentoDeEntradaId));
    return {
      ...{ ordenId, numero: orden.numero, fecha: orden.fecha },
      documentoDeEntradaId: orden.documentoDeEntradaId,
      movimientoDeEntradaId: entrada!.id,
      diferencias: await this.sinPonerAlDia(ordenId),
    };
  }

  private async sinPonerAlDia(ordenId: string) {
    const filas = await transaccionEnCurso()
      .select({ id: diferenciasDeCosto.id, fecha: diferenciasDeCosto.fecha, monto: diferenciasDeCosto.monto })
      .from(diferenciasDeCosto)
      .where(and(eq(diferenciasDeCosto.ordenId, ordenId), isNull(diferenciasDeCosto.actualizacionId)));
    return filas.map(conCentavos);
  }

  async agregar(datos: ActualizacionNueva, diferenciaIds: readonly string[]) {
    const { montoCentavos, absorbidoCentavos, aResultadosCentavos, ...resto } = datos;
    const transaccion = transaccionEnCurso();
    await transaccion.insert(actualizacionesDeCosto).values({
      ...resto,
      empresaId: sql`nullif(current_setting('app.empresa_id', true), '')::uuid`,
      monto: deCentavos(montoCentavos),
      absorbido: deCentavos(absorbidoCentavos),
      aResultados: deCentavos(aResultadosCentavos),
    });
    await transaccion
      .update(diferenciasDeCosto)
      .set({ actualizacionId: datos.id })
      .where(inArray(diferenciasDeCosto.id, [...diferenciaIds]));
  }

  async actualizaciones() {
    const filas = await consultaDeActualizaciones().orderBy(desc(actualizacionesDeCosto.creadoEn));
    return filas.map(({ documentoDeAjusteId: _, ...fila }) => conCentavos(fila));
  }

  async actualizacion(id: string) {
    const [fila] = await consultaDeActualizaciones().where(eq(actualizacionesDeCosto.id, id));
    return fila ? conCentavos(fila) : null;
  }

  async vigentesDe(ordenId: string) {
    const filas = await transaccionEnCurso()
      .select({ id: actualizacionesDeCosto.id })
      .from(actualizacionesDeCosto)
      .where(and(eq(actualizacionesDeCosto.ordenId, ordenId), eq(actualizacionesDeCosto.estado, 'vigente')))
      .orderBy(desc(actualizacionesDeCosto.creadoEn), desc(actualizacionesDeCosto.id));
    return filas.map((fila) => fila.id);
  }

  async anular(id: string, { usuarioId, motivo }: DatosDeAnulacionDeActualizacion) {
    const transaccion = transaccionEnCurso();
    await transaccion
      .update(actualizacionesDeCosto)
      .set({ estado: 'anulada', anuladoEn: new Date(), anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(actualizacionesDeCosto.id, id));
    await transaccion
      .update(diferenciasDeCosto)
      .set({ actualizacionId: null })
      .where(eq(diferenciasDeCosto.actualizacionId, id));
  }

  async hayLotesEn(anio: number) {
    const [fila] = await transaccionEnCurso()
      .select({ id: ordenes.id })
      .from(ordenes)
      .where(and(eq(ordenes.estado, 'terminada'), sql`extract(year from ${ordenes.fecha}) = ${anio}`))
      .limit(1);
    return Boolean(fila);
  }
}
