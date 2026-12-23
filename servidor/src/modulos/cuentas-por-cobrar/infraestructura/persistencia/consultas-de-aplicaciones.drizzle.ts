import { and, asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AplicacionConDocumentos,
  ConsultasDeAplicaciones,
} from '../../aplicacion/puertos/puertos-de-aplicaciones.js';
import { esAplicacionAutomatica } from '../../dominio/aplicacion-de-abono.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import { aplicacionesDeAbonos } from './aplicaciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { aplicacionDeAbonoDeFila } from './repositorio-de-aplicaciones.drizzle.js';

const abonos = alias(documentosDeCartera, 'abonos');
const cargos = alias(documentosDeCartera, 'cargos');
const corregidos = alias(documentosDeCartera, 'corregidos');

const resumen = (t: typeof abonos.$inferSelect) => ({ id: t.id, tipo: t.tipo, serie: t.serie, numero: t.numero });

/** Las aplicaciones vigentes de un documento con el nombre de sus dos lados. RLS limita las filas a la empresa. */
export class ConsultasDeAplicacionesDrizzle implements ConsultasDeAplicaciones {
  async vigentesDe({ id, clase }: Pick<DocumentoPorCobrar, 'id' | 'clase'>): Promise<AplicacionConDocumentos[]> {
    const lado = clase === 'abono' ? aplicacionesDeAbonos.abonoId : aplicacionesDeAbonos.cargoId;
    const filas = await transaccionEnCurso()
      .select({ aplicacion: aplicacionesDeAbonos, abono: abonos, cargo: cargos, corregido: corregidos })
      .from(aplicacionesDeAbonos)
      .innerJoin(abonos, eq(abonos.id, aplicacionesDeAbonos.abonoId))
      .innerJoin(cargos, eq(cargos.id, aplicacionesDeAbonos.cargoId))
      .leftJoin(corregidos, eq(corregidos.id, abonos.documentoAfectadoId))
      .where(and(eq(lado, id), eq(aplicacionesDeAbonos.vigente, true)))
      .orderBy(asc(aplicacionesDeAbonos.fecha), asc(aplicacionesDeAbonos.creadoEn));
    return filas.map((fila) => ({
      aplicacion: aplicacionDeAbonoDeFila(fila.aplicacion),
      abono: resumen(fila.abono),
      cargo: resumen(fila.cargo),
      automatica: esAplicacionAutomatica(fila.corregido, fila.cargo),
    }));
  }
}
