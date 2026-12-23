import { and, eq, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ComponentesDelSaldoSinCartera } from '../../dominio/liquidacion/liquidacion-de-anulacion.js';
import type { ComponentesDelSaldoAFavor } from '../../dominio/liquidacion/saldo-sin-cartera.js';
import { documentos } from './documentos.tablas.js';
import { registradaAntesDeIngresar } from './retenciones-sin-cartera.sql.js';

/** La columna va calificada a mano: se usa dentro de subconsultas correlacionadas. */
const ID = sql.raw('libro_de_ventas.documentos.id');

const liquidado = (filtro: string): SQL<string> =>
  sql<string>`coalesce((select sum(l.monto) from libro_de_ventas.liquidaciones_de_documento l
    where l.documento_id = ${ID} and ${sql.raw(filtro)}), 0)::text`;

const dadoDeBaja = (clase: string): SQL<string> =>
  sql<string>`coalesce((select sum(b.monto) from libro_de_ventas.bajas_sin_cartera b
    where b.documento_id = ${ID} and b.estado = 'vigente' and b.clase = ${clase}), 0)::text`;

/** Lo que rebajaron las notas vigentes que corrigen al documento con `rebaja_por_cobrar_sin_cartera`. */
const rebajasDeNotas = sql<string>`coalesce((select sum(l.monto) from libro_de_ventas.liquidaciones_de_documento l
  join libro_de_ventas.documentos n on n.id = l.documento_id
  where n.documento_afectado_id = ${ID} and n.estado = 'vigente' and l.momento = 'registro'
    and l.clase = 'rebaja_por_cobrar_sin_cartera'), 0)::text`;

/** Solo las retenciones que bajan «Clientes sin auxiliar»: las posteriores al ingreso ya son de la cartera. */
const retenciones = sql<string>`coalesce((select sum(r.monto) from libro_de_ventas.retenciones_recibidas r
  where r.documento_id = ${ID} and r.estado = 'vigente' and ${sql.raw(registradaAntesDeIngresar('r'))}), 0)::text`;

const columnas = {
  id: documentos.id,
  estado: documentos.estado,
  tipo: documentos.tipo,
  serie: documentos.serie,
  numero: documentos.numero,
  clienteId: documentos.clienteId,
  clienteNombre: terceros.nombreMostrar,
  fechaEmision: documentos.fechaEmision,
  total: documentos.total,
  porCobrar: liquidado("l.momento = 'registro' and l.clase = 'por_cobrar_sin_cartera'"),
  alRegistrar: liquidado("l.momento = 'registro'"),
  favorAlRegistrar: liquidado("l.momento = 'registro' and l.clase = 'saldo_a_favor_sin_cartera'"),
  favorAlAnular: liquidado("l.momento = 'anulacion' and l.clase = 'saldo_a_favor_sin_cartera'"),
  bajasPorCobrar: dadoDeBaja('por_cobrar_sin_cartera'),
  bajasDeSaldoAFavor: dadoDeBaja('saldo_a_favor_sin_cartera'),
  rebajasDeNotas,
  retencionesVigentes: retenciones,
};

function consulta(donde: SQL | undefined) {
  return transaccionEnCurso()
    .select(columnas)
    .from(documentos)
    .leftJoin(clientes, eq(clientes.id, documentos.clienteId))
    .leftJoin(terceros, eq(terceros.id, clientes.terceroId))
    .where(donde)
    .orderBy(documentos.fechaEmision, documentos.id);
}

export type FilaSinCartera = Awaited<ReturnType<typeof consulta>>[number];

/** Los documentos con alguna liquidación por cobrar o a favor: los candidatos a tener saldo fuera de la cartera. */
export function documentosCandidatos(documentoId?: string) {
  const conLiquidacion = sql`exists (select 1 from libro_de_ventas.liquidaciones_de_documento l
    where l.documento_id = ${ID} and l.clase in ('por_cobrar_sin_cartera', 'saldo_a_favor_sin_cartera'))`;
  return consulta(and(conLiquidacion, documentoId ? eq(documentos.id, documentoId) : undefined));
}

export function componentesPorCobrar(fila: FilaSinCartera): ComponentesDelSaldoSinCartera {
  return {
    porCobrar: aCentavos(fila.porCobrar),
    bajasVigentes: aCentavos(fila.bajasPorCobrar),
    rebajasDeNotas: aCentavos(fila.rebajasDeNotas),
    retencionesVigentes: aCentavos(fila.retencionesVigentes),
    retencionesAlRegistrar: Math.max(0, aCentavos(fila.total) - aCentavos(fila.alRegistrar)),
  };
}

export function componentesDelSaldoAFavor(fila: FilaSinCartera): ComponentesDelSaldoAFavor {
  return {
    vigente: fila.estado === 'vigente',
    tipo: fila.tipo,
    alRegistrar: aCentavos(fila.favorAlRegistrar),
    alAnular: aCentavos(fila.favorAlAnular),
    bajasVigentes: aCentavos(fila.bajasDeSaldoAFavor),
  };
}

/** Los componentes de «Clientes sin auxiliar» de un documento; todo en cero si no tiene liquidaciones de ese tipo. */
export async function componentesDelDocumento(documentoId: string): Promise<ComponentesDelSaldoSinCartera> {
  const [fila] = await documentosCandidatos(documentoId);
  if (fila) return componentesPorCobrar(fila);
  return { porCobrar: 0, bajasVigentes: 0, rebajasDeNotas: 0, retencionesVigentes: 0, retencionesAlRegistrar: 0 };
}
