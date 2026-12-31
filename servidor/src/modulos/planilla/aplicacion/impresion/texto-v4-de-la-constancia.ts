import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { LineaDeReciboDto } from '../dto/recibo.dto.js';
import { conSuUnidad, quetzales } from './escritura-de-la-cuenta.js';
import { lineaDelComputo } from './linea-del-computo.js';
import { ddmmaaaaConBarras as fecha } from './marcas-del-impreso.js';
import { NOMBRE_DE_LA_PRESTACION_V1 } from './texto-v1-de-la-constancia.js';

/*
 * La versión 4 del texto de la constancia (QA-10): la misma información de la 3, dicha para quien firma, con las fechas
 * como dd/mm/aaaa y, en las vacaciones, los días que se pagan.
 */

const dinero = (monto: string | null): string => quetzales(aCentavos(monto ?? '0'));
const hay = (monto: string): boolean => aCentavos(monto) > 0;
const dias = (cifra: string | null): string => conSuUnidad(cifra ?? '0.00', 'día');

const SEGUN = {
  salario_vigente: 'según su sueldo actual',
  promedio: 'según el promedio de lo que ganó',
  doceava: 'la doceava parte de lo que ganó',
} as const;

const titulo = ({ prestacion, periodoDePrestacion }: ComputoDeFiniquitoDto): string => {
  const nombre = NOMBRE_DE_LA_PRESTACION_V1[prestacion];
  return periodoDePrestacion === null ? nombre : `${nombre} del período que empezó el ${fecha(periodoDePrestacion)}`;
};

const elSaldo = ({ saldoInicialAl }: ComputoDeFiniquitoDto): string =>
  `el saldo inicial que la empresa declaró al ${fecha(saldoInicialAl ?? '')}`;

/** Lo que se paga; si la empresa ajustó la línea, también lo que daba el cálculo y el motivo. */
function aPagar(computo: ComputoDeFiniquitoDto, lineas: readonly LineaDeReciboDto[]): string {
  const linea = lineaDelComputo(computo, lineas);
  if (linea === undefined || linea.monto === null) return `A pagar: ${dinero(computo.monto)}.`;
  const pagar = `A pagar: ${dinero(linea.monto)}`;
  if (linea.motivoDeAjuste === null || linea.monto === computo.monto) return `${pagar}.`;
  return `${pagar} (la empresa lo ajustó; el cálculo daba ${dinero(computo.monto)}. Motivo: ${linea.motivoDeAjuste}).`;
}

function yaPagado({ yaPagado: total, yaPagadoPorCondicion }: ComputoDeFiniquitoDto): string {
  const porCondicion = hay(yaPagadoPorCondicion)
    ? ` (de eso, ${dinero(yaPagadoPorCondicion)} como pago fijo según las condiciones de su contrato)`
    : '';
  return `Ya pagado: ${dinero(total)}${porCondicion}.`;
}

/** El valor por día sale redondeado: si al multiplicarlo no da lo calculado, se dice. */
function elValorPorDia(computo: ComputoDeFiniquitoDto): string {
  const porDia = `${dinero(computo.salarioUsado)} por día, ${SEGUN[computo.metodo]}`;
  const daExacto =
    Math.round(Number(computo.diasPagados) * aCentavos(computo.salarioUsado)) === aCentavos(computo.calculado);
  return daExacto ? porDia : `${porDia} (el valor por día se muestra redondeado al centavo)`;
}

/** Lo pendiente de antes y, si hubo, lo que ya gozó de esos años: sin decirlo parecería que no ha gozado nada. */
function deAniosAnteriores({ diasGozadosDeAniosCumplidos: gozados, diasPendientesIniciales }: ComputoDeFiniquitoDto) {
  const pendientes = dias(diasPendientesIniciales);
  if (!gozados) return ` y de años anteriores tiene pendientes ${pendientes}`;
  return `; de años ya cumplidos ya gozó ${dias(gozados)} y tiene pendientes ${pendientes}`;
}

function deLasVacaciones(computo: ComputoDeFiniquitoDto): string {
  const derecho = `Por ese tiempo le tocan ${dias(computo.diasDeDerecho)} de vacaciones; de este año de servicio ya gozó ${dias(computo.diasGozados)}${deAniosAnteriores(computo)}.`;
  if (computo.diasPagados === null) return derecho;
  const pagados = `${derecho} Se le pagan ${dias(computo.diasPagados)}`;
  // Con comisiones, cada año va con el promedio de la ventana de su aniversario (CT art. 134).
  if (computo.cuentaPorAnio) return `${pagados}: ${computo.cuentaPorAnio}.`;
  return `${pagados} a ${elValorPorDia(computo)}.`;
}

/** Los días que se cuentan y con qué salario. */
function cuenta(computo: ComputoDeFiniquitoDto): string {
  const tiempo = `Se cuentan ${dias(computo.diasComputados)}, del ${fecha(computo.computoDesde)} al ${fecha(computo.computoHasta)}, en un año de ${computo.divisorAnual} días.`;
  if (computo.prestacion === 'vacaciones') return `${tiempo} ${deLasVacaciones(computo)}`;
  return `${tiempo} ${laBase(computo)}`;
}

/**
 * La cifra de la que sale el aguinaldo o el Bono 14. No es el sueldo: con sueldo fijo es la parte del sueldo mensual que
 * toca a los días contados (entera con el período completo) y, si no, la doceava parte de lo ganado.
 */
function laBase(computo: ComputoDeFiniquitoDto): string {
  const { metodo, salarioUsado, diasComputados, divisorAnual } = computo;
  if (metodo !== 'salario_vigente') {
    // Sin un día trabajado no hubo ganado que promediar: la cifra sale de su último salario ordinario.
    const origen = todoSuspendido(computo) ? 'según su último salario ordinario' : SEGUN.doceava;
    return `Para calcularlo se usó ${dinero(salarioUsado)}, ${origen}.`;
  }
  if (Number(diasComputados) >= divisorAnual) {
    return `Por esos días se toma su sueldo mensual completo: ${dinero(salarioUsado)}.`;
  }
  return `La parte proporcional de su sueldo mensual por esos días es ${dinero(salarioUsado)}.`;
}

const todoSuspendido = ({ diasSuspendidos, diasDelPromedio }: ComputoDeFiniquitoDto): boolean =>
  Boolean(diasSuspendidos) && diasSuspendidos === diasDelPromedio;

/** Lo que viene del saldo inicial que la empresa declaró (§26.7); vacío si el cómputo no lo usó. */
function delSaldo(computo: ComputoDeFiniquitoDto): string {
  if (computo.saldoInicialAl === null) return '';
  const { yaPagadoPorSaldoInicial: pagado, pendienteDelSaldoInicial: pendiente } = computo;
  const partes = [
    hay(pagado) ? `ya pagado ${dinero(pagado)}` : null,
    hay(pendiente) ? `pendiente ${dinero(pendiente)}` : null,
    computo.diasDelSaldoInicial && `${dias(computo.diasDelSaldoInicial)} de vacaciones pendientes`,
    computo.diasACuentaDelSaldoInicial &&
      `${dias(computo.diasACuentaDelSaldoInicial)} de vacaciones ya gozados por adelantado`,
  ].filter(Boolean);
  const detalle = partes.length === 0 ? '' : `: ${partes.join(', ')}`;
  return ` Según ${elSaldo(computo)}${detalle}.`;
}

function deLaSuspension(computo: ComputoDeFiniquitoDto): string {
  const { diasSuspendidos, diasDelPromedio } = computo;
  if (!diasSuspendidos) return '';
  if (todoSuspendido(computo)) {
    return ` Estuvo suspendido los ${diasDelPromedio} días que se miran para el promedio: se usó su último salario ordinario.`;
  }
  return ` De los ${diasDelPromedio} días que se miran para el promedio, ${diasSuspendidos} fueron de suspensión: el promedio se hizo sin ellos, para que la suspensión no baje el pago.`;
}

/** Un período que ya había cerrado al corte del saldo inicial: sin nada pendiente, o lo declarado y lo pagado después. */
function delPeriodoCerrado(computo: ComputoDeFiniquitoDto, lineas: readonly LineaDeReciboDto[]): string {
  if (!hay(computo.calculado) && !hay(computo.yaPagado)) {
    return `${titulo(computo)}: no queda nada pendiente, según ${elSaldo(computo)}.`;
  }
  return `${titulo(computo)}. Según ${elSaldo(computo)}, estaba pendiente ${dinero(computo.calculado)}. Pagado después: ${dinero(computo.yaPagado)}. ${aPagar(computo, lineas)}`;
}

/** Un párrafo por prestación y período. */
export function notaDelComputoV4(computo: ComputoDeFiniquitoDto, lineas: readonly LineaDeReciboDto[]): string {
  if (computo.cerradoAlCorte) return delPeriodoCerrado(computo, lineas);
  const cifras = `Calculado: ${dinero(computo.calculado)}. ${yaPagado(computo)} ${aPagar(computo, lineas)}`;
  return `${titulo(computo)}. ${cuenta(computo)} ${cifras}${delSaldo(computo)}${deLaSuspension(computo)}`;
}
