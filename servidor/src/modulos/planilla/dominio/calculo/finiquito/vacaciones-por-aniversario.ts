import { sumarDias } from '../../periodos-de-planilla.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { numeroDeTexto } from '../dinero.js';
import { aEntero, aTexto, CERO, entre, esCero, menor, por, restar, sumar, type Fraccion } from '../fraccion.js';
import type { AniosAnteriores } from './anios-de-servicio.js';
import { salarioDiario, ventanaDeVacaciones, ventanaNominalDeVacaciones } from './salario-de-vacaciones.js';
import { saldoQueCubre } from './saldo-inicial.js';
import type { EntradaDeFiniquito } from './tipos.js';

/**
 * A quien gana comisión, los días pendientes de cada año cumplido se pagan con el promedio de la ventana que terminaba en
 * su aniversario (CT art. 134), no con la de la fecha de fin (DET-5B).
 */
export interface ValorDeLasVacaciones {
  /** Lo que valen todos los días que se pagan, en centavos y sin redondear. */
  total: Fraccion;
  /** La cuenta escrita año por año; `null` si todo va con el diario de la fecha de fin. */
  cuenta: string | null;
  /** Algún año no tiene historia: sus días van con el diario de la fecha de fin. */
  sinHistoriaDeSuAnio: boolean;
}

interface Pedido {
  anios: AniosAnteriores;
  pendientes: Fraccion;
  pagables: Fraccion;
  diarioDeFin: Fraccion;
}

/** El diario de la ventana del aniversario que cerró ese año; `null` si el sistema no la tiene completa. */
function diarioDelAnio(entrada: EntradaDeFiniquito, hasta: string): Fraccion | null {
  const suya = { ...entrada, fechaDeFin: hasta };
  const { desde } = ventanaNominalDeVacaciones(suya);
  const cubierta = entrada.historial.some((recibo) => recibo.desde <= desde);
  if (!cubierta || saldoQueCubre(entrada) !== null) return null;
  return salarioDiario(suya, ventanaDeVacaciones(suya)).elegido;
}

interface TramoDeAnio {
  dias: Fraccion;
  diario: Fraccion;
  nombre: string;
}

const enQuetzales = (diario: Fraccion): string => `Q ${deCentavos(aEntero(diario))}`;

/** Los días pendientes repartidos del año más reciente al más antiguo: lo gozado ya consumió los más viejos. */
function tramosPorAnio(entrada: EntradaDeFiniquito, { anios, pendientes, diarioDeFin }: Pedido) {
  const porAnio = numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio);
  const tramos: TramoDeAnio[] = [];
  let resto = pendientes;
  let sinHistoria = false;
  for (const { hasta } of anios.anios) {
    if (esCero(resto)) break;
    const dias = menor(resto, porAnio);
    const suyo = diarioDelAnio(entrada, hasta);
    sinHistoria ||= suyo === null;
    const aniversario = sumarDias(hasta, 1);
    tramos.push({ dias, diario: suyo ?? diarioDeFin, nombre: `año cumplido el ${aniversario}` });
    resto = restar(resto, dias);
  }
  return { tramos, sinHistoria };
}

/** Todo con el diario de la fecha de fin. */
const conElDiarioDeFin = ({ pagables, diarioDeFin }: Pedido): ValorDeLasVacaciones => ({
  total: por(diarioDeFin, pagables),
  cuenta: null,
  sinHistoriaDeSuAnio: false,
});

export function valorarPorAniversario(entrada: EntradaDeFiniquito, pedido: Pedido): ValorDeLasVacaciones {
  if (esCero(pedido.pendientes)) return conElDiarioDeFin(pedido);
  const { tramos, sinHistoria } = tramosPorAnio(entrada, pedido);
  const deAnios = tramos.reduce((suma, { dias }) => sumar(suma, dias), CERO);
  const resto = restar(pedido.pagables, deAnios);
  const todos = [...tramos, { dias: resto, diario: pedido.diarioDeFin, nombre: 'hasta la fecha de fin' }];
  const conDias = todos.filter(({ dias }) => !esCero(dias));
  const total = conDias.reduce((suma, { dias, diario }) => sumar(suma, por(diario, dias)), CERO);
  const partes = conDias.map(({ dias, diario, nombre }) => `${aTexto(dias)} días × ${enQuetzales(diario)} (${nombre})`);
  return { total, cuenta: partes.join(' + '), sinHistoriaDeSuAnio: sinHistoria };
}

/** El diario que, por los días pagados, da el total: es lo que se guarda como salario usado. */
export const diarioPromedio = (total: Fraccion, pagables: Fraccion, deFin: Fraccion): Fraccion =>
  esCero(pagables) ? deFin : entre(total, pagables);
