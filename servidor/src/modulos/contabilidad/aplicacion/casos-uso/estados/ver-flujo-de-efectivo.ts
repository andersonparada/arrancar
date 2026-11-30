import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { unirSecciones } from '../../../dominio/estados/comparativo.js';
import { ejercicioDe, mismaFechaDelAnioAnterior } from '../../../dominio/estados/fechas-de-estados.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { FlujoDeEfectivoDto } from '../../dto/estados.dto.js';
import { ArmadorDeEstados, type FlujoConEfectivo } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { parDeImportes, seccionComparativaADto } from './formato-de-estados.js';

export interface FiltroDelFlujoDeEfectivo {
  desde: string;
  hasta: string;
}

/** El método cuadra si la variación que arma es la que tuvieron las cuentas de efectivo. */
const cuadra = ({ flujo, efectivoAlInicioCentavos, efectivoAlFinalCentavos }: FlujoConEfectivo) =>
  flujo.variacionCalculadaCentavos === efectivoAlFinalCentavos - efectivoAlInicioCentavos;

const seccionDe = (
  actual: FlujoConEfectivo,
  anterior: FlujoConEfectivo,
  clave: 'operacion' | 'inversion' | 'financiamiento',
) => seccionComparativaADto(unirSecciones([actual.flujo[clave]], [anterior.flujo[clave]])[0]!);

interface PeriodosDelFlujo {
  filtro: FiltroDelFlujoDeEfectivo;
  previo: FiltroDelFlujoDeEfectivo;
  actual: FlujoConEfectivo;
  anterior: FlujoConEfectivo;
}

/** El flujo del rango y el del año anterior, lado a lado. */
function flujoADto({ filtro, previo, actual, anterior }: PeriodosDelFlujo) {
  return {
    ...filtro,
    desdeAnterior: previo.desde,
    hastaAnterior: previo.hasta,
    operacion: seccionDe(actual, anterior, 'operacion'),
    inversion: seccionDe(actual, anterior, 'inversion'),
    financiamiento: seccionDe(actual, anterior, 'financiamiento'),
    sinClasificar: parDeImportes(actual.flujo.sinClasificarCentavos, anterior.flujo.sinClasificarCentavos),
    variacionDelEfectivo: parDeImportes(
      actual.flujo.variacionCalculadaCentavos,
      anterior.flujo.variacionCalculadaCentavos,
    ),
    efectivoAlInicio: parDeImportes(actual.efectivoAlInicioCentavos, anterior.efectivoAlInicioCentavos),
    efectivoAlFinal: parDeImportes(actual.efectivoAlFinalCentavos, anterior.efectivoAlFinalCentavos),
    cuadra: cuadra(actual) && cuadra(anterior),
  };
}

export class VerFlujoDeEfectivo {
  private readonly armador: ArmadorDeEstados;

  constructor(private readonly dependencias: DependenciasDeEstados) {
    this.armador = new ArmadorDeEstados(dependencias.consultas);
  }

  /**
   * El flujo de efectivo por el método indirecto: el resultado neto y la variación de las cuentas de balance por su
   * clase de flujo (operación, inversión, financiamiento), con el comparativo del año anterior y la comprobación contra
   * lo que tenían las cuentas de efectivo. No cuenta las partidas de cierre anual.
   * @throws RangoDeFechasInvalido si `desde` es posterior a `hasta`.
   */
  async ejecutar(operador: Operador, filtro: FiltroDelFlujoDeEfectivo): Promise<FlujoDeEfectivoDto> {
    exigirRangoValido(filtro.desde, filtro.hasta);
    const previo = { desde: mismaFechaDelAnioAnterior(filtro.desde), hasta: mismaFechaDelAnioAnterior(filtro.hasta) };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuentas = await this.dependencias.consultas.cuentas();
      const actual = await this.armador.flujoDelRango(filtro, cuentas);
      const anterior = await this.armador.flujoDelRango(previo, cuentas);
      const ejercicio = ejercicioDe(filtro.hasta);
      return {
        ...(await encabezadoDeEstado(this.dependencias, { operador, ejercicio })),
        ...flujoADto({ filtro, previo, actual, anterior }),
      };
    });
  }
}
