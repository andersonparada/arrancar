import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  calcularRemanentesDeRetenciones,
  type FormularioConRemanente,
} from '../../../dominio/periodos/remanentes-de-retenciones.js';
import type { CifrasDeVentas } from '../../puertos/cifras-de-ventas.js';
import type { RepositorioDePeriodos } from '../../puertos/puertos-de-periodos.js';
import { armarLibro, type DependenciasParaArmarElLibro } from '../libro/consultar-libro.js';
import { remanenteAnteriorDelPeriodo, type SaldosDeInicioAnotados } from './remanentes-del-periodo.js';

export interface DependenciasDeLoAnotado extends DependenciasParaArmarElLibro {
  periodos: RepositorioDePeriodos;
  cifrasDeVentas: Pick<CifrasDeVentas, 'delPeriodo'>;
}

export interface MesAnotado {
  /** `AAAA-MM-01` del mes que nadie declaró. */
  periodo: string;
  formulario: FormularioConRemanente;
}

/**
 * Lo que el mes dejaría a favor (crédito y retenciones, en centavos y por separado) con lo que hay anotado hoy; lo que no se sabe de
 * meses anteriores cuenta como cero. `null` si el mes no tiene compras ni ventas. Solo sirve para avisar.
 */
export async function loAnotadoDelMes(
  dependencias: DependenciasDeLoAnotado,
  operador: Operador,
  { periodo, formulario }: MesAnotado,
): Promise<SaldosDeInicioAnotados | null> {
  const { libro } = await armarLibro(dependencias, operador, periodo);
  const ventas = await dependencias.cifrasDeVentas.delPeriodo(operador, periodo);
  const hayVentas = ventas.some((respuesta) => respuesta.cifras.some((cifra) => Number(cifra.valor) !== 0));
  if (libro.filas.length === 0 && !hayVentas) return null;
  const anterior = await remanenteAnteriorDelPeriodo(dependencias.periodos, { periodo, formulario });
  const calculo = calcularRemanentesDeRetenciones({
    formulario,
    ventas,
    creditoCentavos: libro.resumen.creditoFiscalDelPeriodo,
    anterior: {
      retencionesCentavos: anterior.retencionesCentavos ?? 0,
      creditoCentavos: anterior.creditoCentavos ?? 0,
    },
  });
  return saldosAlSiguiente(calculo);
}

/** Los dos saldos con que cierra el cálculo; sin cálculo no queda nada a favor. */
function saldosAlSiguiente(calculo: ReturnType<typeof calcularRemanentesDeRetenciones>): SaldosDeInicioAnotados {
  return {
    creditoCentavos: aCentavos(calculo?.creditoAlSiguiente ?? '0.00'),
    retencionesCentavos: aCentavos(calculo?.remanenteAlSiguiente ?? '0.00'),
  };
}
