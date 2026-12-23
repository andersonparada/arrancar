import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeClase } from '../../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { armarCastigos } from '../../../dominio/reportes-de-cartera/castigos.js';
import { armarCobrosRealizados } from '../../../dominio/reportes-de-cartera/cobros-realizados.js';
import { exigirQueQuepaEnPantalla, rangoDelReporte } from '../../../dominio/reportes-de-cartera/rango.js';
import {
  castigosDto,
  cobrosRealizadosDto,
  type CastigosDto,
  type CobrosRealizadosDto,
} from '../../dto/reportes-de-cartera-del-periodo.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { DependenciasDeReportesDeCartera } from '../../apoyo/reportes-de-cartera/dependencias.js';

export interface SolicitudDelPeriodo {
  desde?: string | undefined;
  hasta?: string | undefined;
  clienteId?: string | undefined;
  clase: FiltroDeClase;
}

export interface SolicitudDeCobrosRealizados extends SolicitudDelPeriodo {
  forma?: string | undefined;
  medio?: string | undefined;
  cuentaBancariaId?: string | undefined;
  /** Excel no tiene tope de líneas. */
  sinTope?: boolean;
}

const SOLO_LEE = 'Solo lee; con la cartera apagada los reportes quedan de solo lectura';

/** Cobros realizados en el período, con los anulados y rechazados aparte (§14.2 de cartera). */
export class ReporteDeCobrosRealizados extends CasoDeUsoConFuncion<SolicitudDeCobrosRealizados, CobrosRealizadosDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudDeCobrosRealizados): Promise<CobrosRealizadosDto> {
    const { consultas, reloj } = this.dependencias;
    const rango = rangoDelReporte(solicitud, await reloj.hoy(operador));
    const filas = await consultas.cobrosDelPeriodo({ ...solicitud, ...rango });
    const reporte = armarCobrosRealizados(filas, { ...rango, clase: solicitud.clase });
    exigirQueQuepaEnPantalla(reporte.cobros.length + reporte.anulados.length, solicitud.sinTope ?? false);
    return cobrosRealizadosDto({ ...reporte, ...rango });
  }
}

/** Castigos y recuperaciones del período, con su causa y el régimen de ISR del momento. */
export class ReporteDeCastigos extends CasoDeUsoConFuncion<SolicitudDelPeriodo, CastigosDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudDelPeriodo): Promise<CastigosDto> {
    const { consultas, reloj } = this.dependencias;
    const rango = rangoDelReporte(solicitud, await reloj.hoy(operador));
    const filas = await consultas.castigosDelPeriodo({ ...rango, clienteId: solicitud.clienteId });
    return castigosDto({ ...armarCastigos(filas, { ...rango, clase: solicitud.clase }), ...rango });
  }
}
