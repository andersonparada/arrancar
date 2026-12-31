import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ClaveDeDocumentoDeVenta } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { ocupaSuNumero } from './documentos.restricciones-de-otro-mes.js';
import { documentos } from './documentos.tablas.js';

/** Mismo tipo, serie y número, o la misma autorización FEL. */
function conElMismoNumeroOAutorizacion(clave: ClaveDeDocumentoDeVenta) {
  const mismoNumero = and(
    sql`coalesce(${documentos.tipoDte}, ${documentos.tipo}) = ${clave.tipoOTipoDte}`,
    sql`coalesce(${documentos.serie}, '') = ${clave.serie ?? ''}`,
    eq(documentos.numero, clave.numero),
  );
  const misma = clave.autorizacionFel
    ? sql`(${documentos.autorizacionFel} = ${clave.autorizacionFel} or ${documentos.sustitutaAutorizacionFel} = ${clave.autorizacionFel})`
    : sql`false`;
  return sql`((${mismoNumero}) or ${misma})`;
}

/** Candado de la transacción sobre una autorización FEL: la ocupan dos columnas y ningún índice las cruza. */
async function bloquearAutorizacion(autorizacionFel: string): Promise<void> {
  await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(lower(${autorizacionFel}), 0))`);
}

/**
 * Ocupan su número lo vigente y lo anulado en la SAT (ese número no se reutiliza); lo anulado por error de captura o
 * por no ser de la empresa no estorba al documento correcto. Es la misma condición de los índices únicos.
 */
export async function buscarRepetido(
  clave: ClaveDeDocumentoDeVenta,
  exceptoId?: string,
): Promise<{ id: string } | null> {
  if (clave.autorizacionFel) await bloquearAutorizacion(clave.autorizacionFel);
  const [fila] = await transaccionEnCurso()
    .select({ id: documentos.id })
    .from(documentos)
    .where(
      and(
        conElMismoNumeroOAutorizacion(clave),
        exceptoId ? ne(documentos.id, exceptoId) : undefined,
        ocupaSuNumero(documentos),
      ),
    )
    .limit(1);
  return fila ?? null;
}

export async function fechaDeUnRegistroAnuladoPorError(clave: ClaveDeDocumentoDeVenta): Promise<string | null> {
  const [fila] = await transaccionEnCurso()
    .select({ anuladoEn: documentos.anuladoEn })
    .from(documentos)
    .where(
      and(
        conElMismoNumeroOAutorizacion(clave),
        sql`${documentos.causaDeAnulacion} in ('error_de_captura', 'no_corresponde_a_la_empresa')`,
      ),
    )
    .orderBy(desc(documentos.anuladoEn))
    .limit(1);
  return fila?.anuladoEn ? fechaLocalEn(fila.anuladoEn, ZONA_HORARIA_POR_OMISION) : null;
}
