import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OrdenDeEmbargoDto } from '../../aplicacion/dto/orden-de-embargo.dto.js';
import type { UbicacionDeOrden } from '../../aplicacion/puertos/puertos-de-embargos.js';
import type {
  OrdenDelMismoExpediente,
  RepositorioDeOrdenesDeEmbargo,
} from '../../aplicacion/puertos/puertos-de-ordenes.js';
import type { DatosDelOficio } from '../../dominio/embargos/datos-de-orden.js';
import { nuevaReferenciaDeEmbargo } from '../../dominio/referencia-de-embargo.js';
import { ContinuacionesDeOrdenesDrizzle } from './continuaciones-de-ordenes.drizzle.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { ordenesDeEmbargo } from './ordenes-de-embargo.tablas.js';

const INTENTOS = 5;

type Fila = typeof ordenesDeEmbargo.$inferSelect;

/** Lo que la pantalla ve: sin la ubicación, quién fijó el receptor ni las marcas. */
function aDto(fila: Fila): OrdenDeEmbargoDto {
  const { empresaId, descuentoId, localidadId, grupoDePagoId, receptorFijadoPor, ...resto } = fila;
  const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...orden } = resto;
  return orden;
}

export class RepositorioDeOrdenesDrizzle
  extends ContinuacionesDeOrdenesDrizzle
  implements RepositorioDeOrdenesDeEmbargo
{
  async agregar(
    ubicacion: UbicacionDeOrden,
    oficio: DatosDelOficio,
    ordenOriginalId: string | null = null,
  ): Promise<void> {
    for (let intento = 0; intento < INTENTOS; intento += 1) {
      const creadas = await transaccionEnCurso()
        .insert(ordenesDeEmbargo)
        .values({ ...ubicacion, ...oficio, ordenOriginalId, referencia: nuevaReferenciaDeEmbargo() })
        .onConflictDoNothing({ target: [ordenesDeEmbargo.empresaId, ordenesDeEmbargo.referencia] })
        .returning({ descuentoId: ordenesDeEmbargo.descuentoId });
      if (creadas.length > 0) return;
    }
    throw new Error('No se pudo dar una referencia única a la orden de embargo.');
  }

  async corregir(descuentoId: string, oficio: DatosDelOficio, porCompletar: boolean): Promise<void> {
    // «Al beneficiario» no se escribe: el nombre lo pone la base y solo lo renueva al cambiar la entrega o el beneficiario.
    const { receptorOrdenado, ...demas } = oficio;
    const receptor = oficio.entregaOrdenada === 'al_beneficiario' ? {} : { receptorOrdenado };
    await transaccionEnCurso()
      .update(ordenesDeEmbargo)
      .set({ ...demas, ...receptor, porCompletar })
      .where(eq(ordenesDeEmbargo.descuentoId, descuentoId));
  }

  async darPorCompletaSiYaEsta(descuentoId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`
      update planilla.ordenes_de_embargo o set por_completar = false, actualizado_en = now()
        from planilla.descuentos_programados d
       where d.id = o.descuento_id and o.descuento_id = ${descuentoId}::uuid and o.por_completar
         and (o.oficio_numero is not null or o.oficio_sin_numero) and o.oficio_fecha is not null
         and o.recibida_por is not null and o.entrega_ordenada is not null and o.receptor_ordenado is not null
         and (d.clase <> 'embargo_alimentos' or (o.inicio_segun_el_oficio is not null and o.alcanza_lo_retenido is not null
           and o.trae_atrasos is not null and (o.trae_atrasos = 'si') = (d.alimentos_atrasados_desde is not null)))`);
  }

  async nombreDelBeneficiario(descuentoId: string): Promise<string | null> {
    const { rows } = await transaccionEnCurso().execute<{ nombre: string }>(sql`
      select left(t.nombre_mostrar, 150) as nombre from planilla.descuentos_programados d
        join terceros.terceros t on t.id = d.beneficiario_tercero_id and t.cuenta_id = d.cuenta_id
       where d.id = ${descuentoId}::uuid`);
    return rows[0]?.nombre ?? null;
  }

  async delMismoExpediente(orden: {
    trabajadorId: string;
    expediente: string;
    exceptoId: string;
  }): Promise<OrdenDelMismoExpediente | null> {
    const { forma, cuota, porcentaje, clase, estado, expediente, trabajadorId, id } = descuentosProgramados;
    const [fila] = await transaccionEnCurso()
      .select({ forma, cuota, porcentaje })
      .from(descuentosProgramados)
      .where(
        and(
          eq(trabajadorId, orden.trabajadorId),
          ne(id, orden.exceptoId),
          eq(estado, 'vigente'),
          inArray(clase, ['embargo_alimentos', 'embargo_comun']),
          sql`lower(trim(${expediente})) = lower(trim(${orden.expediente}))`,
        ),
      )
      .limit(1);
    return fila ?? null;
  }

  async deDescuentos(ids: readonly string[]): Promise<Map<string, OrdenDeEmbargoDto>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select()
      .from(ordenesDeEmbargo)
      .where(inArray(ordenesDeEmbargo.descuentoId, [...ids]));
    return new Map(filas.map((fila) => [fila.descuentoId, aDto(fila)]));
  }
}
