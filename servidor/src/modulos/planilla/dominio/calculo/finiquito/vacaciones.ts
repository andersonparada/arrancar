import type { Periodo } from '../../periodos-de-planilla.js';
import { aEntero, aTexto, CERO, fraccion, mayor, por, restar, sumar, type Fraccion } from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import { aniosAnteriores, repartirGoces } from './anios-de-servicio.js';
import { diasDelRango, ultimoAniversario } from './fechas.js';
import { saldoQueCubre } from './saldo-inicial.js';
import {
  devengadoEnLaVentana,
  salarioDiario,
  suspensionDeLaVentana,
  ventanaDeVacaciones,
  type SalarioDiario,
} from './salario-de-vacaciones.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito } from './tipos.js';

/** Lo que salió de calcular las vacaciones, para armar su cómputo. */
interface VacacionesCalculadas {
  desde: string;
  dias: number;
  derecho: Fraccion;
  gozados: Fraccion;
  /** Días que quedaron sin gozar de los años de servicio completos anteriores. */
  pendientes: Fraccion;
  ventana: Periodo;
  diario: SalarioDiario;
  calculado: number;
  provisionado: number;
}

function computoArmado(entrada: EntradaDeFiniquito, v: VacacionesCalculadas): ComputoDeFiniquito {
  return {
    prestacion: 'vacaciones',
    periodoDePrestacion: null,
    computoDesde: v.desde,
    computoHasta: entrada.fechaDeFin,
    diasComputados: `${v.dias}.00`,
    ventanaDesde: v.ventana.desde,
    ventanaHasta: v.ventana.hasta,
    metodo: v.diario.metodo,
    baseDeLaVentana: aEntero(devengadoEnLaVentana(entrada, v.ventana)),
    salarioUsado: aEntero(v.diario.elegido),
    salarioAlternativo: v.diario.alternativo === null ? null : aEntero(v.diario.alternativo),
    divisorAnual: entrada.configuracion.divisorAnual,
    diasDeDerecho: aTexto(v.derecho),
    diasGozados: aTexto(v.gozados),
    diasPendientesIniciales: aTexto(v.pendientes),
    calculado: v.calculado,
    yaPagado: 0,
    monto: v.calculado,
    provisionado: v.provisionado,
    parametros: parametrosDe(entrada, v),
  };
}

/** Lo que queda en la foto del cómputo; los días pagados sirven para abonar un finiquito posterior de la cadena (§23.7.3 fila 8). */
const parametrosDe = (entrada: EntradaDeFiniquito, v: VacacionesCalculadas): ComputoDeFiniquito['parametros'] => {
  const saldo = saldoQueCubre(entrada);
  const delSaldo: ComputoDeFiniquito['parametros'] =
    saldo === null ? {} : { saldoInicialAl: saldo.fechaDeCorte, diasDelSaldoInicial: saldo.diasDeVacacionesPendientes };
  return {
    diasPorAnio: entrada.cifras.vacacionesDiasPorAnio,
    mesesDelPromedio: entrada.configuracion.mesesDelPromedioDeVacaciones,
    diasPagados: aTexto(diasPagables(v)),
    ...delSaldo,
    ...parametrosDeLaSuspension(entrada, v.ventana),
  };
};

/** Los días suspendidos que se sacaron del promedio y de cuántos, solo si hubo alguno. */
function parametrosDeLaSuspension(entrada: EntradaDeFiniquito, ventana: Periodo): ComputoDeFiniquito['parametros'] {
  const { dias, suspendidos } = suspensionDeLaVentana(entrada, ventana);
  return suspendidos === 0 ? {} : { diasSuspendidos: suspendidos, diasDeLaVentana: dias };
}

/** Los días que se pagan: los del año en curso menos los gozados que no cupieron antes, más los de años anteriores. */
function diasPagables(dias: { derecho: Fraccion; gozados: Fraccion; pendientes: Fraccion }) {
  const delAnio = mayor(restar(dias.derecho, dias.gozados), CERO);
  return sumar(delAnio, dias.pendientes);
}

/**
 * El cómputo de las vacaciones proporcionales (CT art. 133, párrafo 2): `15 días × días del año de servicio ÷ divisor`,
 * menos los ya gozados, más lo que quedó sin gozar de los años completos anteriores (CT arts. 130, 133 y 136), por el
 * salario diario; sin redondear nada hasta el monto final. Al terminar la relación se paga lo proporcional sin importar
 * los días trabajados (art. 133; el art. 131 rige el goce).
 */
export function computoDeVacaciones(entrada: EntradaDeFiniquito, provisionado: number): ComputoDeFiniquito {
  const desde = ultimoAniversario(entrada.antiguedadDesde, entrada.fechaDeFin);
  const dias = diasDelRango({ desde, hasta: entrada.fechaDeFin });
  const derecho = por(
    numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio),
    fraccion(dias, entrada.configuracion.divisorAnual),
  );
  const anteriores = aniosAnteriores(entrada, desde);
  const { pendientes, gozadosDelAnioEnCurso: gozados } = repartirGoces(entrada, {
    anteriores,
    inicioDelAnioEnCurso: desde,
  });
  const pagables = diasPagables({ derecho, gozados, pendientes });
  const ventana = ventanaDeVacaciones(entrada);
  const diario = salarioDiario(entrada, ventana);
  const calculado = aEntero(por(diario.elegido, pagables));
  const datos = { desde, dias, derecho, gozados, pendientes, ventana, diario, calculado, provisionado };
  return computoArmado(entrada, datos);
}
