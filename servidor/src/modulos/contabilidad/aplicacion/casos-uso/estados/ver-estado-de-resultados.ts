import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { unirFilas, unirSecciones } from '../../../dominio/estados/comparativo.js';
import { ejercicioDe, mismaFechaDelAnioAnterior } from '../../../dominio/estados/fechas-de-estados.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { EstadoDeResultadosDto } from '../../dto/estados.dto.js';
import { ArmadorDeEstados } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { filaComparativaADto, seccionComparativaADto } from './formato-de-estados.js';

export interface FiltroDelEstadoDeResultados {
  desde: string;
  hasta: string;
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
        secciones: unirSecciones(actualEstado.secciones, anteriorEstado.secciones, true).map(seccionComparativaADto),
        utilidades: unirFilas(actualEstado.utilidades, anteriorEstado.utilidades).map(filaComparativaADto),
      };
    });
  }
}
