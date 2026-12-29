import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { mesPendienteAnterior, siguienteMesPorCerrar } from '../../../dominio/cierre/calendario-de-cierre.js';
import { ejercicioPorCerrar, ejercicioReabrible } from '../../../dominio/cierre/ejercicios-pendientes.js';
import type { EstadoDeLosPeriodosDto } from '../../dto/cierre.dto.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { aPeriodoDto } from './dtos-de-cierre.js';

/** Los períodos de la empresa, cuál toca cerrar y cuál es el único que se puede reabrir (`periodos.ver`). */
export class ListarPeriodos {
  constructor(private readonly dependencias: DependenciasDeCierre) {}

  ejecutar(operador: Operador): Promise<EstadoDeLosPeriodosDto> {
    const { unidadDeTrabajo, inicios, periodos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('compartido');
      const ultimoCerrado = await periodos.ultimoNoAbierto();
      const listados = await periodos.listar();
      const porCerrar = inicio && { periodos: listados, fechaDeInicio: inicio.fecha, hoy: await reloj.hoy(operador) };
      return {
        siguienteMes: inicio ? siguienteMesPorCerrar({ ultimoCerrado, fechaDeInicio: inicio.fecha }) : null,
        mesPendienteAnterior: inicio
          ? mesPendienteAnterior({ periodos: listados, ultimoCerrado, fechaDeInicio: inicio.fecha })
          : null,
        ultimoCerrado,
        ejercicioPorCerrar: porCerrar ? ejercicioPorCerrar(porCerrar) : null,
        ejercicioReabrible: ejercicioReabrible(listados, ultimoCerrado),
        periodos: listados.map(aPeriodoDto),
      };
    });
  }
}
