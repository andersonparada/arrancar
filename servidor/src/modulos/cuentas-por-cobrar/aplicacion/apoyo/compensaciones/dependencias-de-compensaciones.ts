import type { RepositorioDeAnulacionDeCobros } from '../../puertos/puertos-de-anulacion.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConfiguracionDeCobros, RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type {
  ConsultasDeCompensaciones,
  PagosPorCompensacion,
  PartesDeCompensacion,
  PoliticaDelUmbral,
  RepositorioDeCompensaciones,
  RetencionesPorCobrar,
} from '../../puertos/puertos-de-compensaciones.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

export interface DependenciasDeCompensaciones {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  archivos: DocumentosProtegidos;
  compensaciones: RepositorioDeCompensaciones;
  lecturas: ConsultasDeCompensaciones;
  partes: PartesDeCompensacion;
  retenciones: RetencionesPorCobrar;
  pagos: PagosPorCompensacion;
  cobros: RepositorioDeCobros;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  cargaInicial: CargaInicial;
  cabida: CabidaDeMovimientos;
  configuracion: ConfiguracionDeCobros;
  libro: LibroDeVentasProcesado;
  publicadorEventos: PublicadorEventos;
  politicaDelUmbral: PoliticaDelUmbral;
}

/** Anular además bloquea el cobro y sus cargos y lo da de baja. */
export interface DependenciasDeAnularCompensacion extends DependenciasDeCompensaciones {
  saldos: Pick<SaldosDeCobros, 'bloquear'>;
  anulaciones: RepositorioDeAnulacionDeCobros;
  movimientos: MovimientosDeDocumentos;
}
