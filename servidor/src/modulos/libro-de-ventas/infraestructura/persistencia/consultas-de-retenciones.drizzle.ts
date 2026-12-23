import { and, desc, eq, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeRetenciones,
  FiltroDeConstancias,
  FiltroDeRetenciones,
} from '../../aplicacion/puertos/puertos-de-retenciones.js';
import type { ConstanciaRecibida } from '../../dominio/retenciones/constancia-recibida.js';
import type { RetencionRecibida } from '../../dominio/retenciones/retencion-recibida.js';
import { constanciasRecibidas } from './constancias-recibidas.tablas.js';
import { COLUMNAS_DE_RETENCION, constanciaDeFila, retencionDeFila } from './retencion-recibida.mapeador.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

const LIMITE = 500;

const estadoDe = (estado: 'vigente' | 'anulada' | 'todos' | undefined) => {
  const filtrado = estado ?? 'vigente';
  return filtrado === 'todos' ? undefined : filtrado;
};

/** Las condiciones de la lista de retenciones; el estado por omisión son las vigentes. */
function condicionesDeRetenciones(filtro: FiltroDeRetenciones): Array<SQL | undefined> {
  const t = retencionesRecibidas;
  const estado = estadoDe(filtro.estado);
  return [
    filtro.documentoId ? eq(t.documentoId, filtro.documentoId) : undefined,
    filtro.clienteId ? eq(t.clienteId, filtro.clienteId) : undefined,
    filtro.periodo ? sql`${t.periodoDeAplicacion} = date_trunc('month', ${filtro.periodo}::date)::date` : undefined,
    estado ? eq(t.estado, estado) : undefined,
    ...condicionesDeLaConstancia(filtro.constancia),
  ];
}

function condicionesDeLaConstancia(constancia: FiltroDeRetenciones['constancia']): Array<SQL | undefined> {
  const t = retencionesRecibidas;
  if (constancia === 'con') return [isNotNull(t.constanciaId)];
  return constancia === 'sin' ? [isNull(t.constanciaId)] : [];
}

/** Lecturas de retenciones y constancias para las pantallas; RLS limita todo a la empresa de la transacción. */
export class ConsultasDeRetencionesDrizzle implements ConsultasDeRetenciones {
  async listar(filtro: FiltroDeRetenciones): Promise<RetencionRecibida[]> {
    const t = retencionesRecibidas;
    const filas = await transaccionEnCurso()
      .select(COLUMNAS_DE_RETENCION)
      .from(t)
      .where(and(...condicionesDeRetenciones(filtro)))
      .orderBy(desc(t.periodoDeAplicacion), desc(t.creadoEn), desc(t.id))
      .limit(LIMITE);
    return filas.map(retencionDeFila);
  }

  async listarConstancias(filtro: FiltroDeConstancias): Promise<ConstanciaRecibida[]> {
    const t = constanciasRecibidas;
    const estado = estadoDe(filtro.estado);
    const filas = await transaccionEnCurso()
      .select()
      .from(t)
      .where(
        and(
          filtro.clienteId ? eq(t.clienteId, filtro.clienteId) : undefined,
          filtro.impuesto ? eq(t.impuesto, filtro.impuesto) : undefined,
          estado ? eq(t.estado, estado) : undefined,
        ),
      )
      .orderBy(desc(t.fecha), desc(t.creadoEn), desc(t.id))
      .limit(LIMITE);
    return filas.map(constanciaDeFila);
  }

  async archivoDeLaConstancia(constanciaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ archivoId: constanciasRecibidas.archivoId })
      .from(constanciasRecibidas)
      .where(eq(constanciasRecibidas.id, constanciaId));
    return fila?.archivoId ?? null;
  }
}
