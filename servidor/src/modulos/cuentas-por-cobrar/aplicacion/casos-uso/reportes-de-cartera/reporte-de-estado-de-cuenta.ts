import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeClase } from '../../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { armarEstadoDeCuenta } from '../../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import { describirFiltros, filtroDeClase } from '../../../dominio/reportes-de-cartera/filtros-del-reporte.js';
import { exigirQueQuepaEnPantalla, rangoDelReporte } from '../../../dominio/reportes-de-cartera/rango.js';
import { estadoDeCuentaDto, type EstadoDeCuentaDto } from '../../dto/reportes-de-cartera.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { DependenciasDeReportesDeCartera } from '../../apoyo/reportes-de-cartera/dependencias.js';

export interface SolicitudDeEstadoDeCuenta {
  clienteId: string;
  desde?: string | undefined;
  hasta?: string | undefined;
  clase: FiltroDeClase;
  mostrarAnulados: boolean;
  /** Excel no tiene tope de líneas. */
  sinTope?: boolean;
  /** Excel pide los pares entre clases aunque estén las dos, para que la columna «Clase» sume bien. */
  conPares?: boolean;
}

/** El estado de cuenta de un cliente, con saldo anterior y saldo corrido (§14.2 de cartera). */
export class ReporteDeEstadoDeCuentaDelCliente extends CasoDeUsoConFuncion<
  SolicitudDeEstadoDeCuenta,
  EstadoDeCuentaDto
> {
  readonly requisito = exento('Solo lee; con la cartera apagada los reportes quedan de solo lectura');

  constructor(private readonly dependencias: DependenciasDeReportesDeCartera) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, RangoDeCarteraInvalido, RangoDeCarteraMuyLargo, ReporteDeCarteraConDemasiadasLineas */
  protected async correr(operador: Operador, solicitud: SolicitudDeEstadoDeCuenta): Promise<EstadoDeCuentaDto> {
    const { consultas, reloj } = this.dependencias;
    const { clienteId, clase, mostrarAnulados } = solicitud;
    const rango = rangoDelReporte(solicitud, await reloj.hoy(operador));
    const cliente = await consultas.cliente(clienteId);
    if (!cliente) throw new RecursoNoEncontrado('El cliente');
    const hechos = await consultas.hechosDelCliente(clienteId, rango.hasta);
    const conPares = solicitud.conPares ?? false;
    const estado = armarEstadoDeCuenta(hechos, { ...rango, clase, mostrarAnulados, conPares });
    exigirQueQuepaEnPantalla(estado.lineas.length, solicitud.sinTope ?? false);
    const filtros = describirFiltros([
      ['Cliente', cliente.nit ? `${cliente.clienteNombre} (NIT ${cliente.nit})` : cliente.clienteNombre],
      filtroDeClase(clase),
      mostrarAnulados ? 'Incluye anulados' : null,
    ]);
    const datos = { ...rango, clase, filtros, notas: [], cliente: { clienteId, ...cliente } };
    return estadoDeCuentaDto({ ...estado, ...datos });
  }
}
