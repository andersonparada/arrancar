import { sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaCitada } from '../../aplicacion/dto/impresion.dto.js';
import type { EmisionDeConstancia, EmisionesDeConstancia } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { emisionesDeConstancia } from './emisiones-de-constancia.tablas.js';

/** Lo que cambia en cada reimpresión; la autoría se pone a mano porque el `$onUpdate` de Drizzle no corre en el `set` de un upsert. */
const UNA_IMPRESION_MAS = {
  impresiones: sql`${emisionesDeConstancia.impresiones} + 1`,
  actualizadoEn: sql`now()`,
  actualizadoPor: deLaTransaccion.usuario(),
};

const COLUMNAS_DE_LA_EMISION = {
  versionDelTexto: emisionesDeConstancia.versionDelTexto,
  impresiones: emisionesDeConstancia.impresiones,
  numeroCitado: emisionesDeConstancia.ordinariaCitadaNumero,
  anioCitado: emisionesDeConstancia.ordinariaCitadaAnio,
  planillas: emisionesDeConstancia.planillasCitadas,
  primeraEmision: sql<string>`to_char(${emisionesDeConstancia.primeraEmisionEn} at time zone 'America/Guatemala', 'YYYY-MM-DD')`,
};

/** Guarda en `planilla.emisiones_de_constancia` la primera emisión de cada constancia y cuenta las impresiones. */
export class EmisionesDeConstanciaDrizzle implements EmisionesDeConstancia {
  async registrarImpresion(
    reciboId: string,
    versionActual: number,
    planillas: PlanillaCitada[],
  ): Promise<EmisionDeConstancia> {
    const [fila] = await transaccionEnCurso()
      .insert(emisionesDeConstancia)
      .values({ reciboId, versionDelTexto: versionActual, planillasCitadas: planillas })
      .onConflictDoUpdate({ target: emisionesDeConstancia.reciboId, set: UNA_IMPRESION_MAS })
      .returning(COLUMNAS_DE_LA_EMISION);
    if (fila === undefined) throw new Error('La emisión de la constancia no se registró.');
    const { numeroCitado, anioCitado, ...resto } = fila;
    const citada = numeroCitado === null || anioCitado === null ? null : { numero: numeroCitado, anio: anioCitado };
    return { ...resto, planillas: resto.planillas ?? [], ordinaria: citada };
  }
}
