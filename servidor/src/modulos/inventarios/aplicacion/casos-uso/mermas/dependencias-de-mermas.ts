import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  ArchivosDeDictamen,
  ConsultasDeMargenes,
  RegimenesDeLaEmpresa,
  RepositorioDeMargenes,
  UmbralDelAvisoDeMerma,
} from '../../puertos/margenes-de-merma.js';

/** El recurso de la auditoría y el dueño de los archivos de los dictámenes. */
export const RECURSO_DE_MERMAS = 'inventarios.mermas';

export interface DependenciasDeMermas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  margenes: RepositorioDeMargenes;
  consultasDeMargenes: ConsultasDeMargenes;
  archivos: ArchivosDeDictamen;
  documentos: DocumentosProtegidos;
  regimenes: RegimenesDeLaEmpresa;
  umbralDelAviso: UmbralDelAvisoDeMerma;
}
