import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type {
  CabidaDeMovimientos,
  ConsultasDeCastigos,
  EmpresaDelCastigo,
  NumeradorDeCastigos,
  RastrosDeArchivos,
  RepositorioDeCastigos,
} from '../../puertos/puertos-de-castigos.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** El recurso con que se auditan los castigos y sus recuperaciones, y dueño de sus archivos. */
export const RECURSO_DE_CASTIGOS = 'cuentas-por-cobrar.castigos';

export interface DependenciasDeCastigos {
  guardia: GuardiaDeFunciones;
  castigos: RepositorioDeCastigos;
  lecturas: ConsultasDeCastigos;
  numerador: NumeradorDeCastigos;
  empresa: EmpresaDelCastigo;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  cargaInicial: CargaInicial;
  archivos: DocumentosProtegidos;
  rastros: RastrosDeArchivos;
  cabida: CabidaDeMovimientos;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
}
