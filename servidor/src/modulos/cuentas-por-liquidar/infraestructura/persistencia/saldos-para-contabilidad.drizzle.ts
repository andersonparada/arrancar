import { and, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type {
  AnticiposPorLiquidarAlCorte,
  ConsultasParaContabilidad,
  DocumentosSinAsignarAlCorte,
} from '../../aplicacion/puertos/consultas-para-contabilidad.js';
import { anticipos } from './anticipos.tablas.js';
import { gastos } from './gastos.tablas.js';

/** Los anticipos entregados al corte que ese día no estaban liquidados ni anulados. */
const enCursoAlCorte = (corte: string) =>
  and(
    lte(anticipos.fecha, corte),
    or(
      eq(anticipos.estado, 'abierto'),
      and(eq(anticipos.estado, 'liquidado'), gt(anticipos.fechaDeLiquidacion, corte)),
      and(eq(anticipos.estado, 'anulado'), gt(anticipos.fechaDeAnulacion, corte)),
    ),
  );

type FilaSinAsignar = { saldo: string; cantidad: number; atrasados: number; desde: string | null };

const FILA_VACIA: FilaSinAsignar = { saldo: '0', cantidad: 0, atrasados: 0, desde: null };

const aDocumentosSinAsignar = (fila: FilaSinAsignar = FILA_VACIA): DocumentosSinAsignarAlCorte => ({
  saldoCentavos: aCentavos(fila.saldo),
  cantidad: fila.cantidad,
  atrasados: { cantidad: fila.atrasados, desde: fila.desde },
});

const vigenteAlCorte = (corte: string) => or(eq(gastos.estado, 'vigente'), gt(gastos.fechaDeAnulacion, corte));

/** En la bandeja al corte: aún sin asignar, o asignado con una fecha posterior a él habiendo sido emitido antes. */
const sinAsignarAlCorte = (corte: string) =>
  or(
    and(isNull(gastos.anticipoId), lte(gastos.fecha, corte)),
    and(isNotNull(gastos.anticipoId), gt(gastos.fecha, corte), lte(documentos.fechaEmision, corte)),
  );

/**
 * Las cifras que Cuentas por liquidar da a Contabilidad. Las tablas tienen seguridad por empresa: quien pregunta ve lo
 * de la empresa de su transacción.
 */
export class ConsultasParaContabilidadDrizzle implements ConsultasParaContabilidad {
  async anticiposPorLiquidar(corte: string): Promise<AnticiposPorLiquidarAlCorte> {
    const db = transaccionEnCurso();
    const [entregado] = await db
      .select({
        total: sql<string>`coalesce(sum(${anticipos.monto}), 0)::text`,
        cantidad: sql<number>`count(*)::int`,
      })
      .from(anticipos)
      .where(enCursoAlCorte(corte));
    const delCorte = db.select({ id: anticipos.id }).from(anticipos).where(enCursoAlCorte(corte));
    const [gastado] = await db
      .select({
        total: sql<string>`coalesce(sum(case when ${gastos.resta} then -${gastos.monto} else ${gastos.monto} end), 0)::text`,
      })
      .from(gastos)
      .where(and(inArray(gastos.anticipoId, delCorte), lte(gastos.fecha, corte), vigenteAlCorte(corte)));
    return {
      porJustificarCentavos: aCentavos(entregado?.total ?? '0') - aCentavos(gastado?.total ?? '0'),
      cantidad: entregado?.cantidad ?? 0,
    };
  }

  async documentosSinAsignar(corte: string): Promise<DocumentosSinAsignarAlCorte> {
    // El asignado con fecha posterior al corte seguía sin asignar ese día: cuenta desde su emisión.
    const fecha = sql`case when ${gastos.anticipoId} is null then ${gastos.fecha} else ${documentos.fechaEmision} end`;
    const atrasado = sql`${fecha} <= (${corte}::date - 30)`;
    const [fila] = await transaccionEnCurso()
      .select({
        saldo: sql<string>`coalesce(sum(case when ${gastos.resta} then ${gastos.monto} else -${gastos.monto} end), 0)::text`,
        cantidad: sql<number>`count(*)::int`,
        atrasados: sql<number>`(count(*) filter (where ${atrasado}))::int`,
        desde: sql<string | null>`to_char(min(${fecha}) filter (where ${atrasado}), 'YYYY-MM-DD')`,
      })
      .from(gastos)
      .leftJoin(documentos, eq(documentos.id, gastos.documentoDeCompraId))
      .where(and(eq(gastos.clase, 'documento'), sinAsignarAlCorte(corte), vigenteAlCorte(corte)));
    return aDocumentosSinAsignar(fila);
  }

  async documentosYaAsignados(corte: string): Promise<DocumentosSinAsignarAlCorte> {
    const [fila] = await transaccionEnCurso()
      .select({
        saldo: sql<string>`coalesce(sum(case when ${gastos.resta} then -${gastos.monto} else ${gastos.monto} end), 0)::text`,
        cantidad: sql<number>`count(*)::int`,
      })
      .from(gastos)
      .where(
        and(
          isNotNull(gastos.anticipoId),
          eq(gastos.clase, 'documento'),
          lte(gastos.fecha, corte),
          vigenteAlCorte(corte),
        ),
      );
    return aDocumentosSinAsignar(fila && { ...fila, atrasados: 0, desde: null });
  }
}
