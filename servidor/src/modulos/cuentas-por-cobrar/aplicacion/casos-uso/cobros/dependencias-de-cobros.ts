import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type {
  AutorizacionesDeOperacion,
  ConfiguracionDeCobros,
  ConsultasDeCobros,
  EntornoDelCobro,
  NotasDeBancos,
  NumeradorDeRecibos,
  OrdenesAlBanco,
  RepositorioDeCobros,
  RetencionesDelLibro,
} from '../../puertos/puertos-de-cobros.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

/** El recurso con que se auditan los cobros. */
export const RECURSO_DE_COBROS = 'cuentas-por-cobrar.cobros';

/** Lo que necesita registrar un cobro. */
export interface DependenciasDeCobrar {
  unidadDeTrabajo: UnidadDeTrabajo;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  cobros: RepositorioDeCobros;
  lecturas: ConsultasDeCobros;
  numerador: NumeradorDeRecibos;
  notas: NotasDeBancos;
  banco: OrdenesAlBanco;
  retenciones: RetencionesDelLibro;
  libro: LibroDeVentasProcesado;
  entorno: EntornoDelCobro;
  configuracion: ConfiguracionDeCobros;
  autorizaciones: AutorizacionesDeOperacion;
}

/** Lo que necesita leer cobros y recibos. */
export interface DependenciasDeLeerCobros {
  unidadDeTrabajo: UnidadDeTrabajo;
  cobros: ConsultasDeCobros;
  reloj: Reloj;
}
