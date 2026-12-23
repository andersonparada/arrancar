import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { filtrarPorClase, type FiltroDeClase } from '../../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { describirFiltros, filtroDeClase } from '../../../dominio/reportes-de-cartera/filtros-del-reporte.js';
import { armarSaldosAFavor } from '../../../dominio/reportes-de-cartera/saldos-a-favor.js';
import { armarPorVencer, armarSaldosPorCliente } from '../../../dominio/reportes-de-cartera/saldos.js';
import { filtroDeCliente } from '../../apoyo/reportes-de-cartera/encabezado.js';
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

/** La cartera al corte pedido (hoy por omisión), filtrada por clase, con su línea de filtros. */
async function carteraDe(
  dependencias: DependenciasDeReportesDeCartera,
  operador: Operador,
  { solicitud, extra }: { solicitud: SolicitudAlCorte; extra?: string },
) {
  const { consultas, reloj } = dependencias;
  const corte = solicitud.corte ?? (await reloj.hoy(operador));
  const filtros = describirFiltros([
    await filtroDeCliente(dependencias, solicitud.clienteId),
    filtroDeClase(solicitud.clase),
    extra ?? null,
  ]);
  const cartera = filtrarPorClase(await consultas.carteraAl(corte, solicitud.clienteId), solicitud.clase);
  return { corte, filtros, notas: [], ...cartera };
}

/** Saldos por cliente: por cobrar, vencido y a favor, con deudores y acreedores por separado. */
export class ReporteDeSaldosPorCliente extends CasoDeUsoConFuncion<SolicitudAlCorte, SaldosPorClienteDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudAlCorte): Promise<SaldosPorClienteDto> {
    const { corte, filtros, notas, cartera, excluido } = await carteraDe(this.dependencias, operador, { solicitud });
    return saldosPorClienteDto({ ...armarSaldosPorCliente(cartera, corte), corte, filtros, notas, excluido });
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
    const { dias } = solicitud;
    const extra = `Vencen en los próximos: ${dias} días`;
    const al = await carteraDe(this.dependencias, operador, { solicitud, extra });
    const { corte, filtros, notas, cartera, resto, excluido } = al;
    // Lo excluido se mide igual que el total: solo lo de la otra clase que vence en el mismo plazo.
    const fuera = excluido && { porCobrarCentavos: armarPorVencer(resto, { corte, dias }).totalCentavos };
    return porVencerDto({ ...armarPorVencer(cartera, { corte, dias }), corte, filtros, notas, excluido: fuera });
  }
}

/** Anticipos, pagos de más, notas sin aplicar y documentos cobrados de más, con su antigüedad y su clase. */
export class ReporteDeSaldosAFavor extends CasoDeUsoConFuncion<SolicitudAlCorte, SaldosAFavorDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudAlCorte): Promise<SaldosAFavorDto> {
    const { corte, filtros, notas, cartera, excluido } = await carteraDe(this.dependencias, operador, { solicitud });
    const fuera = excluido && { aFavorCentavos: excluido.aFavorCentavos };
    return saldosAFavorDto({ ...armarSaldosAFavor(cartera, corte), corte, filtros, notas, excluido: fuera });
  }
}
