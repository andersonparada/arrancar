import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { filtrarPorClase, type FiltroDeClase } from '../../../dominio/reportes-de-cartera/cartera-al-corte.js';
import {
  armarPorVencer,
  armarSaldosAFavor,
  armarSaldosPorCliente,
} from '../../../dominio/reportes-de-cartera/saldos.js';
import {
  porVencerDto,
  saldosAFavorDto,
  saldosPorClienteDto,
  type PorVencerDto,
  type SaldosAFavorDto,
  type SaldosPorClienteDto,
} from '../../dto/reportes-de-cartera.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { DependenciasDeReportesDeCartera } from '../../apoyo/reportes-de-cartera/dependencias.js';

export interface SolicitudAlCorte {
  corte?: string | undefined;
  clienteId?: string | undefined;
  clase: FiltroDeClase;
}

const SOLO_LEE = 'Solo lee; con la cartera apagada los reportes quedan de solo lectura';

/** La cartera al corte pedido (hoy por omisión), filtrada por clase. */
async function carteraDe(
  { consultas, reloj }: DependenciasDeReportesDeCartera,
  operador: Operador,
  solicitud: SolicitudAlCorte,
) {
  const corte = solicitud.corte ?? (await reloj.hoy(operador));
  return { corte, ...filtrarPorClase(await consultas.carteraAl(corte, solicitud.clienteId), solicitud.clase) };
}

/** Saldos por cliente: por cobrar, vencido y a favor, con deudores y acreedores por separado. */
export class ReporteDeSaldosPorCliente extends CasoDeUsoConFuncion<SolicitudAlCorte, SaldosPorClienteDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudAlCorte): Promise<SaldosPorClienteDto> {
    const { corte, cartera, excluido } = await carteraDe(this.dependencias, operador, solicitud);
    return saldosPorClienteDto({ ...armarSaldosPorCliente(cartera, corte), corte, excluido });
  }
}

/** Documentos que vencen en los próximos días, con la contraseña del cliente y la fecha probable de pago. */
export class ReporteDeDocumentosPorVencer extends CasoDeUsoConFuncion<
  SolicitudAlCorte & { dias: number },
  PorVencerDto
> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudAlCorte & { dias: number }): Promise<PorVencerDto> {
    const { corte, cartera, excluido } = await carteraDe(this.dependencias, operador, solicitud);
    return porVencerDto({ ...armarPorVencer(cartera, { corte, dias: solicitud.dias }), corte, excluido });
  }
}

/** Anticipos, pagos de más y notas sin aplicar, con su antigüedad y su clase. */
export class ReporteDeSaldosAFavor extends CasoDeUsoConFuncion<SolicitudAlCorte, SaldosAFavorDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudAlCorte): Promise<SaldosAFavorDto> {
    const { corte, cartera, excluido } = await carteraDe(this.dependencias, operador, solicitud);
    return saldosAFavorDto({ ...armarSaldosAFavor(cartera, corte), corte, excluido });
  }
}
