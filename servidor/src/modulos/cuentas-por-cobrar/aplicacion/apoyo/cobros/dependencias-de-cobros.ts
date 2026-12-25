import type {
  ConsultasDeLaRevisionDeDirectos,
  LibroDeVentasDeLaCuenta,
} from '../../puertos/puertos-de-la-revision-de-directos.js';
import type { ConsultasDelControlDelGuardado } from '../../puertos/puertos-del-control-del-guardado.js';
import type { RastroDelTopeDirecto } from '../../puertos/puertos-de-controles.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { ConsultasDelEfectivoDirecto } from '../../puertos/puertos-del-efectivo-directo.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeAjustes, TopeDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type {
  AutorizacionesDeOperacion,
  ConfiguracionDeCobros,
  ConsultasDeCobros,
  DeudaPorClase,
  EntornoDelCobro,
  NotasDeBancos,
  NumeradorDeRecibos,
  OrdenesAlBanco,
  RepositorioDeCobros,
  RetencionesDelLibro,
} from '../../puertos/puertos-de-cobros.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { AjustesVigentes } from '../../puertos/puertos-de-conteos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { CargaInicial, RepositorioDeSaldosIniciales } from '../../puertos/puertos-de-saldos-iniciales.js';

/** El recurso con que se auditan los cobros. */
export const RECURSO_DE_COBROS = 'cuentas-por-cobrar.cobros';

/** Lo que necesita registrar un cobro. */
export interface DependenciasDeCobrar {
  guardia: GuardiaDeFunciones;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  cobros: RepositorioDeCobros;
  lecturas: ConsultasDeCobros;
  numerador: NumeradorDeRecibos;
  deudas: DeudaPorClase;
  notas: NotasDeBancos;
  banco: OrdenesAlBanco;
  retenciones: RetencionesDelLibro;
  saldosIniciales: Pick<RepositorioDeSaldosIniciales, 'buscar'>;
  cargaInicial: CargaInicial;
  libro: LibroDeVentasProcesado;
  entorno: EntornoDelCobro;
  configuracion: ConfiguracionDeCobros;
  autorizaciones: AutorizacionesDeOperacion;
  ajustes: RepositorioDeAjustes;
  tope: TopeDeAjustes;
  cabida: CabidaDeMovimientos;
  ajustesDeConteo: AjustesVigentes;
}

/** Lo que necesita leer cobros y recibos. */
export interface DependenciasDeLeerCobros {
  guardia: GuardiaDeFunciones;
  cobros: ConsultasDeCobros;
  reloj: Reloj;
}

export interface DependenciasDelReporteDeDirectos {
  guardia: GuardiaDeFunciones;
  cobros: Pick<ConsultasDeCobros, 'directosDelRango' | 'origenDeVentaDe'>;
  efectivo: ConsultasDelEfectivoDirecto;
  dinero: DineroGuardado;
  configuracion: Pick<ConfiguracionDeCobros, 'topeDelDirectoCentavos'>;
  rastroDelTope: RastroDelTopeDirecto;
  revision: ConsultasDeLaRevisionDeDirectos;
  libroDeVentas: LibroDeVentasDeLaCuenta;
  guardado: ConsultasDelControlDelGuardado;
}
