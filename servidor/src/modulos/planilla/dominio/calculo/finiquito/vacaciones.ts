import type { Periodo } from '../../periodos-de-planilla.js';
import {
  aEntero,
  aTexto,
  CERO,
  esCero,
  esMenor,
  fraccion,
  mayor,
  por,
  restar,
  sumar,
  type Fraccion,
} from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import { aniosAnteriores, repartirGoces, type RepartoDeVacaciones } from './anios-de-servicio.js';
import { diasDelRango, ultimoAniversario } from './fechas.js';
import { ganaComision } from './comisiones-de-la-ventana.js';
import { huellaDeGoces } from './huella-de-goces.js';
import { saldoQueCubre } from './saldo-inicial.js';
import {
  devengadoEnLaVentana,
  salarioDiario,
  suspensionDeLaVentana,
  ventanaDeVacaciones,
  type SalarioDiario,
} from './salario-de-vacaciones.js';
import { diarioPromedio, valorarPorAniversario, type ValorDeLasVacaciones } from './vacaciones-por-aniversario.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, SaldoInicialDeFiniquito } from './tipos.js';

/** Lo que salió de calcular las vacaciones, para armar su cómputo. */
interface VacacionesCalculadas {
  desde: string;
  dias: number;
  derecho: Fraccion;
  gozados: Fraccion;
  /** Días ya gozados que se cargaron a años de servicio cumplidos. */
  gozadosDeAniosCumplidos: Fraccion;
  /** Días que quedaron sin gozar de los años de servicio completos anteriores. */
  pendientes: Fraccion;
  ventana: Periodo;
  diario: SalarioDiario;
  calculado: number;
  /** El diario que se guarda: el de la ventana o, repartido por año, el promedio de lo pagado. */
  salarioUsado: Fraccion;
  valor: ValorDeLasVacaciones | null;
  provisionado: number;
  /** Lo gozado por adelantado pasa del derecho de su año: el exceso no se cobra. */
  adelantoSobreElDerecho: boolean;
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
    salarioUsado: aEntero(v.salarioUsado),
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
  const delSaldo = saldo === null ? {} : parametrosDelSaldo(saldo, v.adelantoSobreElDerecho);
  return {
    diasPorAnio: entrada.cifras.vacacionesDiasPorAnio,
    mesesDelPromedio: entrada.configuracion.mesesDelPromedioDeVacaciones,
    diasPagados: aTexto(diasPagables(v)),
    ...(v.diario.subidoAlMinimo === true ? { subidoAlMinimo: true } : {}),
    ...delSaldo,
    ...parametrosDeLaSuspension(entrada, v.ventana),
    ...parametrosDeLosGoces(entrada),
    ...parametrosPorAnio(v.valor),
    ...(esCero(v.gozadosDeAniosCumplidos) ? {} : { diasGozadosDeAniosCumplidos: aTexto(v.gozadosDeAniosCumplidos) }),
  };
};

/** La cuenta año por año y si a algún año le faltó historia. */
function parametrosPorAnio(valor: ValorDeLasVacaciones | null): ComputoDeFiniquito['parametros'] {
  if (!valor?.cuenta) return {};
  const cuenta: ComputoDeFiniquito['parametros'] = { cuentaPorAnio: valor.cuenta };
  if (valor.sinHistoriaDeSuAnio) cuenta['sinHistoriaDeSuAnio'] = true;
  return cuenta;
}

/** La huella de los goces registrados, solo si hubo alguno: la aprobación la compara. */
function parametrosDeLosGoces(entrada: EntradaDeFiniquito): ComputoDeFiniquito['parametros'] {
  const goces = huellaDeGoces(entrada);
  return goces === '' ? {} : { goces };
}

/** Los días que declaraba el saldo inicial: los pendientes y, si los hubo, los ya gozados por adelantado. */
function parametrosDelSaldo(saldo: SaldoInicialDeFiniquito, sobreElDerecho: boolean): ComputoDeFiniquito['parametros'] {
  const aCuenta = saldo.diasGozadosACuenta ?? '0';
  return {
    saldoInicialAl: saldo.fechaDeCorte,
    diasDelSaldoInicial: saldo.diasDeVacacionesPendientes,
    ...(esCero(numeroDeTexto(aCuenta)) ? {} : { diasACuentaDelSaldoInicial: aCuenta }),
    ...(sobreElDerecho ? { adelantoSobreElDerecho: true } : {}),
  };
}

/** ¿Lo gozado por adelantado no cabe en el derecho de su año (el cumplido o el proporcional en curso)? */
function adelantoNoCabe({ adelanto, gozadosDelAnioEnCurso }: RepartoDeVacaciones, derecho: Fraccion): boolean {
  if (adelanto === undefined) return false;
  const enCurso = !esCero(adelanto.delAnioEnCurso) && esMenor(derecho, gozadosDelAnioEnCurso);
  return adelanto.excedeElAnioCumplido || enCurso;
}

/** Los días suspendidos y gozados que se sacaron del promedio y de cuántos, solo si hubo alguno. */
function parametrosDeLaSuspension(entrada: EntradaDeFiniquito, ventana: Periodo): ComputoDeFiniquito['parametros'] {
  const { dias, suspendidos, gozados } = suspensionDeLaVentana(entrada, ventana);
  if (suspendidos === 0 && gozados === 0) return {};
  return {
    ...(suspendidos === 0 ? {} : { diasSuspendidos: suspendidos }),
    ...(gozados === 0 ? {} : { diasDeGoce: gozados }),
    diasDeLaVentana: dias,
  };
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
  const reparto = repartirGoces(entrada, { anteriores, inicioDelAnioEnCurso: desde });
  const { pendientes, gozadosDelAnioEnCurso: gozados, gozadosDeAniosCumplidos } = reparto;
  const pagables = diasPagables({ derecho, gozados, pendientes });
  const ventana = ventanaDeVacaciones(entrada);
  const diario = salarioDiario(entrada, ventana);
  const pedido = { anios: anteriores, pendientes, pagables, diarioDeFin: diario.elegido };
  const valor = ganaComision(entrada) ? valorarPorAniversario(entrada, pedido) : null;
  const calculado = aEntero(valor?.total ?? por(diario.elegido, pagables));
  const salarioUsado = valor === null ? diario.elegido : diarioPromedio(valor.total, pagables, diario.elegido);
  const enDias = { desde, dias, derecho, gozados, pendientes, gozadosDeAniosCumplidos };
  const adelantoSobreElDerecho = adelantoNoCabe(reparto, derecho);
  const cuenta = { ventana, diario, calculado, salarioUsado, valor };
  const datos = { ...enDias, ...cuenta, provisionado, adelantoSobreElDerecho };
  return computoArmado(entrada, datos);
}
