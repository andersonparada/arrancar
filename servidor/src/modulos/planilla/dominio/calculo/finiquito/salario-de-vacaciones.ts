import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { CERO, entre, esMenor, fraccion, mayor, por, sumar, type Fraccion } from '../fraccion.js';
import { diasDelRango, inicioDeLosMesesQueTerminanEn, mesesDelRango } from './fechas.js';
import { sumaDelFiniquito, ventanaConDatos } from './comisiones-de-la-ventana.js';
import { sumaEnLaVentana } from './promedios.js';
import { salarioOrdinarioMensual } from './salario-ordinario-mensual.js';
import { saldoQueCubre, sumaDelSaldoEnLaVentana } from './saldo-inicial.js';
import { diasDelTramoDeVacaciones, fueraDeLasVacaciones } from './dias-fuera-de-la-ventana.js';
import { suspensionDelTramo } from './suspension-del-periodo.js';
import type { EntradaDeFiniquito } from './tipos.js';

/** En la liquidación el mes siempre vale 30 días, sin importar `dias_por_mes` (práctica del MINTRAB; §26.6). */
const DIAS_DEL_MES_EN_LA_LIQUIDACION = 30;

/** El primer día de la ventana del art. 134 sin recortarla por la antigüedad: los meses (3 o 12) anteriores a la fecha de fin. */
const inicioNominalDeLaVentana = (entrada: EntradaDeFiniquito): string =>
  inicioDeLosMesesQueTerminanEn(entrada.fechaDeFin, entrada.configuracion.mesesDelPromedioDeVacaciones);

/**
 * Los meses de la ventana: exactamente 3 o 12 si la antigüedad no la recorta; si la recorta, los meses aniversario
 * completos y el mes de ingreso a días ÷ 30 (§26.7). La suma sigue prorrateada por días calendario en las orillas.
 */
function mesesDeLaVentana(entrada: EntradaDeFiniquito, ventana: Periodo): Fraccion {
  return ventana.desde === inicioNominalDeLaVentana(entrada)
    ? fraccion(entrada.configuracion.mesesDelPromedioDeVacaciones)
    : mesesDelRango(ventana);
}

/** Con saldo inicial, los recibos cuentan desde el día siguiente al corte: lo anterior sale del promedio declarado. */
function ventanaDeLosRecibos(entrada: EntradaDeFiniquito, ventana: Periodo) {
  const corte = saldoQueCubre(entrada)?.fechaDeCorte;
  return corte === undefined || corte < ventana.desde ? ventana : { desde: sumarDias(corte, 1), hasta: ventana.hasta };
}

interface BaseEnLaVentana {
  ventana: Periodo;
  base: 'baseVacaciones' | 'extraordinario';
}

/** Los recibos de la cadena en la ventana, repartidos entre sus días con salario (ni suspendidos ni gozados). */
const sumaDeRecibos = (entrada: EntradaDeFiniquito, datos: BaseEnLaVentana): Fraccion =>
  sumaEnLaVentana(entrada.historial, { ...datos, cadena: entrada.cadena, suspendidas: fueraDeLasVacaciones(entrada) });

/** Con todo el tramo suspendido o gozado no hay qué promediar: vale el último salario ordinario por los meses que ocupa el tramo. */
function salarioDelTramo(entrada: EntradaDeFiniquito, { ventana, base }: BaseEnLaVentana): Fraccion {
  if (base === 'extraordinario') return CERO;
  const tramo = ventanaDeLosRecibos(entrada, ventana);
  const parte = fraccion(diasDelRango(tramo), diasDelRango(ventana));
  return por(salarioOrdinarioMensual(entrada), por(mesesDeLaVentana(entrada, ventana), parte));
}

/**
 * La suma de los recibos de la ventana sin que las suspensiones ni los goces la bajen (CT arts. 66 b y 134):
 * `Σ × D ÷ (D − S − G)`, con D los días de relación del tramo y S ∪ G los suspendidos o gozados. Las faltas y los permisos
 * sin goce no se corrigen.
 */
function sumaDeLosRecibos(entrada: EntradaDeFiniquito, datos: BaseEnLaVentana): Fraccion {
  const tramo = ventanaDeLosRecibos(entrada, datos.ventana);
  const { dias, fuera } = diasDelTramoDeVacaciones(entrada, tramo);
  if (fuera > 0 && fuera >= dias) return salarioDelTramo(entrada, datos);
  const suma = sumaDeRecibos(entrada, { ventana: tramo, base: datos.base });
  return fuera === 0 ? suma : por(suma, fraccion(dias, dias - fuera));
}

/** Σ corregida más, con la base de vacaciones, la parte anterior al corte del saldo inicial (ya es un promedio). */
function sumaDeLaVentana(entrada: EntradaDeFiniquito, datos: BaseEnLaVentana): Fraccion {
  // Lo anotado en el finiquito no se corrige por suspensiones: es un monto ganado, no días.
  const recibos = sumar(sumaDeLosRecibos(entrada, datos), sumaDelFiniquito(entrada, datos));
  return datos.base === 'baseVacaciones' ? sumar(recibos, sumaDelSaldo(entrada, datos.ventana)) : recibos;
}

const sumaDelSaldo = (entrada: EntradaDeFiniquito, ventana: Periodo): Fraccion =>
  sumaDelSaldoEnLaVentana(entrada, { ventana, meses: mesesDeLaVentana(entrada, ventana) });

/** Lo devengado en la ventana, sin corregir: lo que la foto del cómputo guarda como base. */
export function devengadoEnLaVentana(entrada: EntradaDeFiniquito, ventana: Periodo): Fraccion {
  const recibos = sumaDeRecibos(entrada, { ventana: ventanaDeLosRecibos(entrada, ventana), base: 'baseVacaciones' });
  const anotado = sumaDelFiniquito(entrada, { ventana, base: 'baseVacaciones' });
  return sumar(sumar(recibos, anotado), sumaDelSaldo(entrada, ventana));
}

/** D, S y G de lo que la ventana toma de los recibos, para la foto del cómputo. */
export function suspensionDeLaVentana(entrada: EntradaDeFiniquito, ventana: Periodo) {
  const tramo = ventanaDeLosRecibos(entrada, ventana);
  const { gozados } = diasDelTramoDeVacaciones(entrada, tramo);
  return { ...suspensionDelTramo(entrada, tramo), gozados };
}

/**
 * El promedio diario de una base en la ventana: (Σ prorrateada ÷ meses de la ventana) ÷ 30. Con sueldo constante da
 * exactamente sueldo ÷ 30.
 */
function promedioDiario(
  entrada: EntradaDeFiniquito,
  datos: { ventana: Periodo; base: 'baseVacaciones' | 'extraordinario' },
): Fraccion {
  const suma = sumaDeLaVentana(entrada, datos);
  return entre(entre(suma, mesesDeLaVentana(entrada, datos.ventana)), fraccion(DIAS_DEL_MES_EN_LA_LIQUIDACION));
}

/**
 * La ventana del promedio: los meses (3 o 12, art. 134) anteriores a la fecha de fin; no empieza antes de la antigüedad
 * (§23.7.3 fila 7).
 */
export function ventanaNominalDeVacaciones(entrada: EntradaDeFiniquito): Periodo {
  const bruta = inicioNominalDeLaVentana(entrada);
  return { desde: bruta > entrada.antiguedadDesde ? bruta : entrada.antiguedadDesde, hasta: entrada.fechaDeFin };
}

/** La ventana que se promedia: a quien gana comisión y no tiene saldo inicial no se le divide entre meses sin datos. */
export const ventanaDeVacaciones = (entrada: EntradaDeFiniquito): Periodo =>
  ventanaConDatos(entrada, ventanaNominalDeVacaciones(entrada));

export interface SalarioDiario {
  elegido: Fraccion;
  alternativo: Fraccion | null;
  metodo: 'salario_vigente' | 'promedio';
  /** El promedio y el sueldo quedaban bajo el salario mínimo. */
  subidoAlMinimo?: boolean;
}

/** El mayor entre el promedio y, con sueldo fijo, `salario mensual ÷ 30 + promedio de lo extraordinario`. */
function sinPiso(entrada: EntradaDeFiniquito, { promedio, extra }: { promedio: Fraccion; extra: Fraccion }) {
  const { salarioMensualVigente: salario, configuracion } = entrada;
  if (salario === null || configuracion.baseDeAguinaldoYBono14 === 'promedio_para_todos') {
    return { elegido: promedio, alternativo: null, metodo: 'promedio' } as const;
  }
  const vigente = sumar(entre(fraccion(salario), fraccion(DIAS_DEL_MES_EN_LA_LIQUIDACION)), extra);
  const elegido = mayor(vigente, promedio);
  const gana = elegido === vigente ? 'salario_vigente' : 'promedio';
  return { elegido, alternativo: gana === 'salario_vigente' ? promedio : vigente, metodo: gana } as const;
}

/**
 * El salario diario de las vacaciones: el promedio de lo ordinario y extraordinario de la ventana (con sueldo fijo, nunca
 * menos que su sueldo; §23.7.3 fila 2) y nunca bajo el mínimo más lo extraordinario.
 */
export function salarioDiario(entrada: EntradaDeFiniquito, ventana: Periodo): SalarioDiario {
  const promedio = promedioDiario(entrada, { ventana, base: 'baseVacaciones' });
  const extra = promedioDiario(entrada, { ventana, base: 'extraordinario' });
  const calculado = sinPiso(entrada, { promedio, extra });
  const { pisoDeVacaciones: piso } = entrada;
  const minimo = piso === undefined ? null : sumar(piso, extra);
  if (minimo === null || !esMenor(calculado.elegido, minimo)) return calculado;
  return { ...calculado, elegido: minimo, subidoAlMinimo: true };
}
