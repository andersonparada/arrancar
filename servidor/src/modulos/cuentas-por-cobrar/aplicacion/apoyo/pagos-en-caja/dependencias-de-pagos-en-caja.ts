import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { LibroDeVentasProcesado, SaldosAlCorte } from '../../puertos/puertos-de-aplicaciones.js';
import type {
  ClasesDeFormasActivas,
  ConfiguracionDeCobros,
  ConsultasDeCobros,
  DeudaPorClase,
  EntornoDelCobro,
  NumeradorDeRecibos,
  RepositorioDeCobros,
} from '../../puertos/puertos-de-cobros.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CatalogoDeCaja, RepositorioDeMovimientos } from '../../puertos/puertos-de-movimientos.js';
import type { ConsultasDePagosEnCaja } from '../../puertos/puertos-de-pagos-en-caja.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que necesita registrar un pago en la caja. */
export interface DependenciasDePagoEnCaja {
  guardia: GuardiaDeFunciones;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  correlativos: Correlativos;
  turnos: Pick<RepositorioDeTurnos, 'bloquear'>;
  movimientos: Pick<RepositorioDeMovimientos, 'agregarSiLaClaveEsNueva'>;
  catalogo: Pick<CatalogoDeCaja, 'medio'>;
  pagos: ConsultasDePagosEnCaja;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  cobros: RepositorioDeCobros;
  lecturas: ConsultasDeCobros;
  numerador: NumeradorDeRecibos;
  deudas: DeudaPorClase;
  libro: LibroDeVentasProcesado;
  entorno: EntornoDelCobro;
  configuracion: ConfiguracionDeCobros;
  cargaInicial: CargaInicial;
}

/** Lo que necesita leer pagos, recibos y la deuda de un cliente en el mostrador. */
export interface DependenciasDeLeerPagosEnCaja {
  guardia: GuardiaDeFunciones;
  pagos: ConsultasDePagosEnCaja;
  lecturas: ConsultasDeCobros;
  saldos: SaldosAlCorte;
  reloj: Reloj;
  formas: ClasesDeFormasActivas;
}
