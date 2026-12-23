import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeClase } from '../../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { armarCastigos } from '../../../dominio/reportes-de-cartera/castigos.js';
import { armarCobrosRealizados } from '../../../dominio/reportes-de-cartera/cobros-realizados.js';
import {
  describirFiltros,
  filtroDeClase,
  filtroDeForma,
  filtroDeMedio,
} from '../../../dominio/reportes-de-cartera/filtros-del-reporte.js';
import { exigirQueQuepaEnPantalla, rangoDelReporte } from '../../../dominio/reportes-de-cartera/rango.js';
import { filtroDeCliente } from '../../apoyo/reportes-de-cartera/encabezado.js';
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

const NOTA_DE_CONCILIACION =
  'Para conciliar con el banco o la caja use «Todas»: un depósito puede pagar documentos de las dos clases.';

type DependenciasDeCobrosRealizados = DependenciasDeReportesDeCartera & {
  entorno: { bancosActivo(operador: Operador): Promise<boolean> };
};

/** La cuenta bancaria solo se nombra con Bancos activo. */
async function filtrosDeCobros(
  dependencias: DependenciasDeCobrosRealizados,
  operador: Operador,
  { clienteId, clase, forma, medio, cuentaBancariaId }: SolicitudDeCobrosRealizados,
): Promise<string> {
  const { consultas, entorno } = dependencias;
  const conCuenta = await entorno.bancosActivo(operador);
  const cuenta = cuentaBancariaId ? await consultas.nombreDeCuenta(cuentaBancariaId) : 'todas';
  return describirFiltros([
    await filtroDeCliente(dependencias, clienteId),
    filtroDeClase(clase),
    filtroDeForma(forma),
    filtroDeMedio(medio),
    conCuenta ? ['Cuenta', cuenta ?? 'no encontrada'] : null,
  ]);
}

/** Cobros realizados en el período, con los anulados y rechazados aparte (§14.2 de cartera). */
export class ReporteDeCobrosRealizados extends CasoDeUsoConFuncion<SolicitudDeCobrosRealizados, CobrosRealizadosDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeCobrosRealizados) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudDeCobrosRealizados): Promise<CobrosRealizadosDto> {
    const { consultas, reloj } = this.dependencias;
    const { clienteId, clase } = solicitud;
    const rango = rangoDelReporte(solicitud, await reloj.hoy(operador));
    const filas = await consultas.cobrosDelPeriodo({ ...rango, clienteId });
    const reporte = armarCobrosRealizados(filas, { ...solicitud, ...rango });
    const lineas = reporte.cobros.length + reporte.anulados.length + (reporte.apertura?.filas.length ?? 0);
    exigirQueQuepaEnPantalla(lineas, solicitud.sinTope ?? false);
    const filtros = await filtrosDeCobros(this.dependencias, operador, solicitud);
    const notas = clase === 'todas' ? [] : [NOTA_DE_CONCILIACION];
    return cobrosRealizadosDto({ ...reporte, ...rango, clase, filtros, notas });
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
    const { clienteId, clase } = solicitud;
    const rango = rangoDelReporte(solicitud, await reloj.hoy(operador));
    const filas = await consultas.castigosDelPeriodo({ ...rango, clienteId });
    const filtros = describirFiltros([await filtroDeCliente(this.dependencias, clienteId), filtroDeClase(clase)]);
    return castigosDto({ ...armarCastigos(filas, { ...rango, clase }), ...rango, filtros, notas: [] });
  }
}
