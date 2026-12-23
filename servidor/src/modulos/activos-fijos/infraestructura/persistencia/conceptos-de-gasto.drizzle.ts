import { and, asc, desc, eq, isNotNull, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { ConceptoDeGastoOfrecido, ConceptosDeGasto } from '../../aplicacion/puertos/conceptos-de-gasto.js';
import { costos } from './costos.tablas.js';
import { descartesDeLineas } from './descartes.tablas.js';

const ofrecible = and(
  eq(conceptosDeGasto.activo, true),
  eq(conceptosDeGasto.esActivoFijo, false),
  eq(conceptosDeGasto.esInventario, false),
)!;

interface Uso {
  conceptoId: string | null;
  cuando: Date;
}

/** El concepto del uso más reciente. */
const elUltimo = (usos: Uso[]): string | null =>
  usos.sort((a, b) => b.cuando.getTime() - a.cuando.getTime())[0]?.conceptoId ?? null;

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConceptosDeGastoDrizzle implements ConceptosDeGasto {
  ofrecidos(): Promise<ConceptoDeGastoOfrecido[]> {
    return transaccionEnCurso()
      .select({ id: conceptosDeGasto.id, nombre: conceptosDeGasto.nombre })
      .from(conceptosDeGasto)
      .where(ofrecible)
      .orderBy(asc(conceptosDeGasto.nombre));
  }

  async nombre(conceptoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: conceptosDeGasto.nombre })
      .from(conceptosDeGasto)
      .where(eq(conceptosDeGasto.id, conceptoId));
    return fila?.nombre ?? null;
  }

  async propuestoParaCompra(conceptoDeCompraId: string): Promise<string | null> {
    const deLaCompra = eq(lineasDeDocumento.conceptoId, conceptoDeCompraId);
    const [descarte] = await this.ultimoDescarte(deLaCompra);
    const [costo] = await this.ultimoCosto(deLaCompra);
    return elUltimo([descarte, costo].filter((uso) => uso !== undefined));
  }

  async propuestoParaClase(claseDeCosto: string): Promise<string | null> {
    const manual = and(eq(costos.origen, 'manual'), eq(costos.claseDeCosto, claseDeCosto as never))!;
    const [costo] = await transaccionEnCurso()
      .select({ conceptoId: costos.conceptoDeGastoId })
      .from(costos)
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, costos.conceptoDeGastoId))
      .where(and(manual, ofrecible))
      .orderBy(desc(costos.creadoEn))
      .limit(1);
    return costo?.conceptoId ?? null;
  }

  private ultimoDescarte(filtro: SQL): Promise<Uso[]> {
    return transaccionEnCurso()
      .select({ conceptoId: descartesDeLineas.conceptoDeGastoId, cuando: descartesDeLineas.creadoEn })
      .from(descartesDeLineas)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, descartesDeLineas.lineaDeDocumentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, descartesDeLineas.conceptoDeGastoId))
      .where(and(filtro, ofrecible))
      .orderBy(desc(descartesDeLineas.creadoEn))
      .limit(1);
  }

  private ultimoCosto(filtro: SQL): Promise<Uso[]> {
    return transaccionEnCurso()
      .select({ conceptoId: costos.conceptoDeGastoId, cuando: costos.creadoEn })
      .from(costos)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, costos.lineaDeDocumentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, costos.conceptoDeGastoId))
      .where(and(filtro, ofrecible, isNotNull(costos.conceptoDeGastoId)))
      .orderBy(desc(costos.creadoEn))
      .limit(1);
  }
}
