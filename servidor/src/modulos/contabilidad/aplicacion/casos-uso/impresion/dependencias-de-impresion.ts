import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PeriodosDelCierre } from '../../puertos/puertos-de-cierre.js';
import type {
  GeneradorDePdfDeLibros,
  IdentidadDeLaEmpresa,
  LectorDeLibros,
  RepositorioDeFolios,
  RepositorioDeImpresiones,
  SaldoDeLaPuente,
} from '../../puertos/puertos-de-impresion.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';

/** Recurso dueño de los PDF de las impresiones, sus anexos y constancias: solo se sirven desde las rutas de este módulo. */
export const RECURSO_DE_IMPRESIONES = 'contabilidad.impresiones';
export const RECURSO_DE_FOLIOS = 'contabilidad.folios';

/** Cambia cuando cambia el diseño de las hojas: queda en cada impresión. */
export const VERSION_DE_PLANTILLA = 1;

/** Lo que usan los casos de uso de la impresión de libros. */
export interface DependenciasDeImpresion {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  documentos: DocumentosProtegidos;
  inicios: RepositorioInicios;
  periodos: PeriodosDelCierre;
  folios: RepositorioDeFolios;
  impresiones: RepositorioDeImpresiones;
  lector: LectorDeLibros;
  generador: GeneradorDePdfDeLibros;
  identidad: IdentidadDeLaEmpresa;
  puente: SaldoDeLaPuente;
}
