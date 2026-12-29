import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { unirSecciones } from '../../../dominio/estados/comparativo.js';
import { ejercicioDe, mismaFechaDelAnioAnterior } from '../../../dominio/estados/fechas-de-estados.js';
import { conLaAperturaTrasElNeto } from '../../../dominio/estados/flujo-de-efectivo.js';
import type { CuentaDeEstado } from '../../../dominio/estados/estado.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { FlujoDeEfectivoDto } from '../../dto/estados.dto.js';
import { aperturaDelRango, netoDeLaApertura, type AperturaConResultados } from './apertura-del-rango.js';
import { ArmadorDeEstados, type FlujoConEfectivo } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { parDeImportes, seccionComparativaADto } from './formato-de-estados.js';
import { notasDelFlujo } from './notas-de-la-apertura.js';
import { renglonesDelFlujo } from './renglones-de-estado.js';

const resultadoDe = (apertura: AperturaConResultados | null) =>
  apertura && { desdeCuando: apertura.desdeCuando, centavos: netoDeLaApertura(apertura) };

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
) => {
  const seccion = unirSecciones([actual.flujo[clave]], [anterior.flujo[clave]])[0]!;
  return seccionComparativaADto({ ...seccion, filas: conLaAperturaTrasElNeto(seccion.filas) });
};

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
      const actual = await this.periodo(filtro, cuentas);
      const anterior = await this.periodo(previo, cuentas);
      const ejercicio = ejercicioDe(filtro.hasta);
      const flujo = flujoADto({ filtro, previo, actual: actual.flujo, anterior: anterior.flujo });
      return {
        ...(await encabezadoDeEstado(this.dependencias, { operador, ejercicio })),
        ...flujo,
        renglones: renglonesDelFlujo(flujo),
        notas: notasDelFlujo({ actual: actual.apertura, anterior: anterior.apertura }),
      };
    });
  }

  private async periodo(rango: FiltroDelFlujoDeEfectivo, cuentas: readonly CuentaDeEstado[]) {
    const apertura = await aperturaDelRango(this.dependencias, rango, cuentas);
    return { apertura, flujo: await this.armador.flujoDelRango(rango, cuentas, resultadoDe(apertura)) };
  }
}
