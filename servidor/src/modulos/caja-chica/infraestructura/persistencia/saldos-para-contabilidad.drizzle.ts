import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type {
  ConsultasParaContabilidad,
  DocumentosSinAsignarAlCorte,
  SaldoContableDeUnFondo,
} from '../../aplicacion/puertos/consultas-para-contabilidad.js';
import { comprobantes } from './comprobantes.tablas.js';
import { fondos } from './fondos.tablas.js';
import { cubiertoAlCorte } from './reportes-de-comprobantes.lectura.js';
import { fondosAbiertosAlCorte, montosAlCorte } from './reportes-de-fondos-al-corte.lectura.js';

type FilaSinAsignar = { saldo: string; cantidad: number; atrasados: number; desde: string | null };

const FILA_VACIA: FilaSinAsignar = { saldo: '0', cantidad: 0, atrasados: 0, desde: null };

const aDocumentosSinAsignar = (fila: FilaSinAsignar = FILA_VACIA): DocumentosSinAsignarAlCorte => ({
  saldoCentavos: aCentavos(fila.saldo),
  cantidad: fila.cantidad,
  atrasados: { cantidad: fila.atrasados, desde: fila.desde },
});

const vigenteAlCorte = (corte: string) =>
  or(eq(comprobantes.estado, 'vigente'), gt(comprobantes.fechaDeAnulacion, corte));

/** En la bandeja al corte: aún sin asignar, o asignado con una fecha posterior a él habiendo sido emitido antes. */
const sinAsignarAlCorte = (corte: string) =>
  or(
    and(isNull(comprobantes.fondoId), lte(comprobantes.fecha, corte)),
    and(isNotNull(comprobantes.fondoId), gt(comprobantes.fecha, corte), lte(documentos.fechaEmision, corte)),
  );

/**
 * Lo asignado a cada fondo y sin reponer al corte, con signo (las notas y los sobrantes restan). A diferencia del reporte de
 * estado de fondos, no deja fuera los comprobantes de un vale abierto: Contabilidad ya los llevó contra Caja chica al
 * asignarlos.
 */
async function asignadoSinReponer(ids: readonly string[], corte: string): Promise<Map<string, number>> {
  const total = sql<string>`coalesce(sum(case when ${comprobantes.resta} then -${comprobantes.monto} else ${comprobantes.monto} end), 0)::text`;
  const filas = await transaccionEnCurso()
    .select({ fondoId: comprobantes.fondoId, total })
    .from(comprobantes)
    .where(
      and(
        inArray(comprobantes.fondoId, [...ids]),
        lte(comprobantes.fecha, corte),
        vigenteAlCorte(corte),
        cubiertoAlCorte(corte),
      ),
    )
    .groupBy(comprobantes.fondoId);
  return new Map(filas.flatMap(({ fondoId, total: t }) => (fondoId === null ? [] : [[fondoId, aCentavos(t)]])));
}

/**
 * Las cifras que Caja chica da a Contabilidad. Las tablas tienen seguridad por empresa (y los fondos, por su alcance):
 * quien pregunta ve lo que su transacción le deja ver.
 */
export class ConsultasParaContabilidadDrizzle implements ConsultasParaContabilidad {
  async saldosDeLosFondos(corte: string): Promise<SaldoContableDeUnFondo[]> {
    const abiertos = await fondosAbiertosAlCorte({ corte });
    if (abiertos.length === 0) return [];
    const ids = abiertos.map(({ id }) => id);
    const [montos, asignado] = await Promise.all([montosAlCorte(ids, corte), asignadoSinReponer(ids, corte)]);
    return abiertos.map(({ id, nombre }) => ({
      fondoId: id,
      nombre,
      saldoCentavos: (montos.get(id) ?? 0) - (asignado.get(id) ?? 0),
    }));
  }

  async documentosSinAsignar(corte: string): Promise<DocumentosSinAsignarAlCorte> {
    // El asignado con fecha posterior al corte seguía sin asignar ese día: cuenta desde su emisión.
    const fecha = sql`case when ${comprobantes.fondoId} is null then ${comprobantes.fecha} else ${documentos.fechaEmision} end`;
    const atrasado = sql`${fecha} <= (${corte}::date - 30)`;
    const [fila] = await transaccionEnCurso()
      .select({
        saldo: sql<string>`coalesce(sum(case when ${comprobantes.resta} then ${comprobantes.monto} else -${comprobantes.monto} end), 0)::text`,
        cantidad: sql<number>`count(*)::int`,
        atrasados: sql<number>`(count(*) filter (where ${atrasado}))::int`,
        desde: sql<string | null>`to_char(min(${fecha}) filter (where ${atrasado}), 'YYYY-MM-DD')`,
      })
      .from(comprobantes)
      .leftJoin(documentos, eq(documentos.id, comprobantes.documentoDeCompraId))
      .where(and(eq(comprobantes.clase, 'documento'), sinAsignarAlCorte(corte), vigenteAlCorte(corte)));
    return aDocumentosSinAsignar(fila);
  }

  async documentosYaAsignados(corte: string): Promise<DocumentosSinAsignarAlCorte> {
    const [fila] = await transaccionEnCurso()
      .select({
        saldo: sql<string>`coalesce(sum(case when ${comprobantes.resta} then -${comprobantes.monto} else ${comprobantes.monto} end), 0)::text`,
        cantidad: sql<number>`count(*)::int`,
      })
      .from(comprobantes)
      .where(
        and(
          isNotNull(comprobantes.fondoId),
          eq(comprobantes.clase, 'documento'),
          lte(comprobantes.fecha, corte),
          vigenteAlCorte(corte),
        ),
      );
    return aDocumentosSinAsignar(fila && { ...fila, atrasados: 0, desde: null });
  }

  async fondosParaEnlazar(): Promise<{ id: string; nombre: string; activo: boolean }[]> {
    const filas = await transaccionEnCurso()
      .select({ id: fondos.id, nombre: fondos.nombre, estado: fondos.estado })
      .from(fondos)
      .orderBy(asc(fondos.nombre));
    return filas.map(({ id, nombre, estado }) => ({ id, nombre, activo: estado === 'abierto' }));
  }
}
