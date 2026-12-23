import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { avisoTrasElIngreso } from '../../../dominio/liquidacion/saldo-sin-cartera.js';
import { periodoQueBloquea } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import { revisarElPeriodo } from '../documentos/guardia-del-periodo.js';
import type {
  CatalogosParaDocumentos,
  ControlDePeriodosParaVentas,
  DestinosDeVenta,
  HistorialFiscalParaVentas,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type {
  ConsultasDeRetenciones,
  RepositorioDeConstancias,
  RepositorioDeRetenciones,
} from '../../puertos/puertos-de-retenciones.js';
import type { RepositorioSinCartera } from '../../puertos/puertos-sin-cartera.js';

/** El recurso de la auditoría de las retenciones y de los archivos de las constancias (`recurso_dueno`). */
export const RECURSO_DE_RETENCIONES = 'libro-de-ventas.retenciones';
export const RECURSO_DE_CONSTANCIAS = 'libro-de-ventas.constancias';

/** Lo que usan los casos de uso de retenciones y constancias. */
export interface DependenciasDeRetenciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  repositorio: RepositorioDeDocumentosDeVenta;
  retenciones: RepositorioDeRetenciones;
  constancias: RepositorioDeConstancias;
  consultas: ConsultasDeRetenciones;
  catalogos: CatalogosParaDocumentos;
  historial: HistorialFiscalParaVentas;
  control: ControlDePeriodosParaVentas;
  destinos: DestinosDeVenta;
  sinCartera: Pick<RepositorioSinCartera, 'saldoTrasElIngreso'>;
  documentos: DocumentosProtegidos;
}

/** Si la factura ya entró a la cartera, lo que el cambio dejó por ingresar (o de más en ella). */
export async function avisosDeLoQueVuelve(
  sinCartera: DependenciasDeRetenciones['sinCartera'],
  documentoId: string | null,
): Promise<string[]> {
  const saldo = documentoId ? await sinCartera.saldoTrasElIngreso(documentoId) : null;
  return saldo === null ? [] : avisoTrasElIngreso(saldo);
}

/**
 * La retención con su fila bloqueada (`for update`), o 404.
 * @throws RecursoNoEncontrado
 */
export async function retencionBloqueada(
  retenciones: Pick<RepositorioDeRetenciones, 'buscar'>,
  retencionId: string,
): Promise<RetencionRecibida> {
  const retencion = await retenciones.buscar(retencionId, true);
  if (!retencion) throw new RecursoNoEncontrado('La retención');
  return retencion;
}

/**
 * Revisa el período de una retención con la guardia de períodos declarados; la de IVA de un agente sin constancia no
 * tiene mes que revisar (se aplica en el de su constancia).
 * @returns los avisos del período.
 * @throws PeriodoDeclarado
 */
export async function revisarElPeriodoDeLaRetencion(
  control: ControlDePeriodosParaVentas,
  retencion: RetencionRecibida,
): Promise<string[]> {
  const periodo = periodoQueBloquea(retencion);
  return periodo === null ? [] : revisarElPeriodo(control, periodo);
}
