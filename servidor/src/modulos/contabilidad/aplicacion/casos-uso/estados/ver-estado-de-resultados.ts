import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuentaDeEstado } from '../../../dominio/estados/estado.js';
import type { EstadoDeResultados } from '../../../dominio/estados/estado-de-resultados.js';
import { unirFilas, unirSecciones } from '../../../dominio/estados/comparativo.js';
import { ejercicioDe, mismaFechaDelAnioAnterior } from '../../../dominio/estados/fechas-de-estados.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { EstadoDeResultadosDto } from '../../dto/estados.dto.js';
import { aperturaDelRango } from './apertura-del-rango.js';
import { ArmadorDeEstados } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { filaComparativaADto, seccionComparativaADto } from './formato-de-estados.js';
import { notasDeResultados } from './notas-de-la-apertura.js';
import { renglonesDeResultados } from './renglones-de-estado.js';

export interface FiltroDelEstadoDeResultados {
  desde: string;
  hasta: string;
}

/** Las secciones y utilidades de los dos períodos lado a lado, con sus renglones en orden. */
function comparar(actual: EstadoDeResultados, anterior: EstadoDeResultados) {
  const secciones = unirSecciones(actual.secciones, anterior.secciones, true).map(seccionComparativaADto);
  const utilidades = unirFilas(actual.utilidades, anterior.utilidades).map(filaComparativaADto);
  return { secciones, utilidades, renglones: renglonesDeResultados(secciones, utilidades) };
}

export class VerEstadoDeResultados {
  private readonly armador: ArmadorDeEstados;

  constructor(private readonly dependencias: DependenciasDeEstados) {
    this.armador = new ArmadorDeEstados(dependencias.consultas);
  }

  /**
   * El estado de resultados del rango, por rubro, con las utilidades bruta, de operación, antes del ISR y neta, y el
   * mismo rango del año anterior como comparativo. No cuenta las partidas de cierre anual.
   * @throws RangoDeFechasInvalido si `desde` es posterior a `hasta`.
   */
  async ejecutar(operador: Operador, filtro: FiltroDelEstadoDeResultados): Promise<EstadoDeResultadosDto> {
    exigirRangoValido(filtro.desde, filtro.hasta);
    const anterior = {
      desde: mismaFechaDelAnioAnterior(filtro.desde),
      hasta: mismaFechaDelAnioAnterior(filtro.hasta),
    };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuentas = await this.dependencias.consultas.cuentas();
      const actualEstado = await this.armador.resultadosDelRango(filtro, cuentas);
      const anteriorEstado = await this.armador.resultadosDelRango(anterior, cuentas);
      const ejercicio = ejercicioDe(filtro.hasta);
      return {
        ...(await encabezadoDeEstado(this.dependencias, { operador, ejercicio })),
        ...filtro,
        desdeAnterior: anterior.desde,
        hastaAnterior: anterior.hasta,
        ...comparar(actualEstado, anteriorEstado),
        notas: await this.notas([filtro, anterior], cuentas),
      };
    });
  }

  private async notas([actual, anterior]: readonly FiltroDelEstadoDeResultados[], cuentas: readonly CuentaDeEstado[]) {
    return notasDeResultados({
      actual: await aperturaDelRango(this.dependencias, actual!, cuentas),
      anterior: await aperturaDelRango(this.dependencias, anterior!, cuentas),
    });
  }
}
