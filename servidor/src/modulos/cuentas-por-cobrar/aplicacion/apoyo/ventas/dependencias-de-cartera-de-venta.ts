import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type {
  ConfiguracionDeCobros,
  ConsultasDeCobros,
  DeudaPorClase,
  EntornoDelCobro,
  NumeradorDeRecibos,
  RepositorioDeCobros,
} from '../../puertos/puertos-de-cobros.js';
import type { PlazoPorOmision, SaldosDeClientes } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasDePagosEnCaja } from '../../puertos/puertos-de-pagos-en-caja.js';
import type { AnulacionDeCobros, VentasEnCartera } from '../../puertos/puertos-de-venta-en-cartera.js';

/** Lo que una venta a crédito, mixta o un pedido usa de la cartera. */
export interface DependenciasDeCarteraDeVenta {
  ventas: VentasEnCartera;
  anulacion: AnulacionDeCobros;
  condiciones: CondicionesDeClientes;
  saldos: SaldosDeClientes;
  plazo: PlazoPorOmision;
  numerador: NumeradorDeRecibos;
  cobros: RepositorioDeCobros;
  deudas: DeudaPorClase;
  medios: Pick<ConsultasDePagosEnCaja, 'medio'>;
  lecturas: ConsultasDeCobros;
  configuracion: ConfiguracionDeCobros;
  entorno: EntornoDelCobro;
}

export interface DependenciasDeLosCobrosDeVenta extends DependenciasDeCarteraDeVenta {
  publicadorEventos: PublicadorEventos;
  correlativos: Correlativos;
}
