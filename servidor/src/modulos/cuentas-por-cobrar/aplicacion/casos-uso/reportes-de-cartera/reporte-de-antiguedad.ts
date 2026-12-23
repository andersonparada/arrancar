import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { armarAntiguedad, type BaseDeAntiguedad } from '../../../dominio/reportes-de-cartera/antiguedad.js';
import { filtrarPorClase, type FiltroDeClase } from '../../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { AVISO_DE_PRESCRIPCION } from '../../../dominio/reportes-de-cartera/prescripcion.js';
import { antiguedadDto, type AntiguedadDto } from '../../dto/reportes-de-cartera.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { ConfiguracionDeReportesDeCartera } from '../../puertos/puertos-de-reportes-de-cartera.js';
import type { DependenciasDeReportesDeCartera } from '../../apoyo/reportes-de-cartera/dependencias.js';

export interface SolicitudDeAntiguedad {
  corte?: string | undefined;
  clienteId?: string | undefined;
  clase: FiltroDeClase;
  /** Por vencimiento (por omisión) o por fecha de emisión. */
  por: BaseDeAntiguedad;
}

type Dependencias = DependenciasDeReportesDeCartera & { configuracion: ConfiguracionDeReportesDeCartera };

/** Antigüedad de saldos por cliente, clase y tramo de la configuración, a una fecha de corte (§14.2 de cartera). */
export class ReporteDeAntiguedad extends CasoDeUsoConFuncion<SolicitudDeAntiguedad, AntiguedadDto> {
  readonly requisito = exento('Solo lee; con la cartera apagada los reportes quedan de solo lectura');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudDeAntiguedad): Promise<AntiguedadDto> {
    const { consultas, configuracion, reloj } = this.dependencias;
    const corte = solicitud.corte ?? (await reloj.hoy(operador));
    const todo = await consultas.carteraAl(corte, solicitud.clienteId);
    const { cartera, excluido } = filtrarPorClase(todo, solicitud.clase);
    const reporte = armarAntiguedad(cartera, {
      corte,
      por: solicitud.por,
      tramos: await configuracion.tramosDeAntiguedad(operador),
      aniosDeAviso: await configuracion.aniosDeAvisoDePrescripcion(operador),
    });
    return antiguedadDto({ ...reporte, corte, excluido, avisoDePrescripcion: AVISO_DE_PRESCRIPCION });
  }
}
