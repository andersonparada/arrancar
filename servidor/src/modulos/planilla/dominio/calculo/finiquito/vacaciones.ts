import { sumarDias } from '../../periodos-de-planilla.js';
import { aEntero, aTexto, CERO, entre, fraccion, mayor, por, restar, sumar, type Fraccion } from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import { aniosAnteriores, repartirGoces } from './anios-de-servicio.js';
import { diasDelRango, mesesDelRango, sumarMeses, ultimoAniversario } from './fechas.js';
import { sumaEnLaVentana } from './promedios.js';
import { saldoQueCubre, sumaDelSaldoEnLaVentana } from './saldo-inicial.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito } from './tipos.js';

/** En la liquidación el mes siempre vale 30 días, sin importar `dias_por_mes` (práctica del MINTRAB; §26.6). */
const DIAS_DEL_MES_EN_LA_LIQUIDACION = 30;

/** El primer día de la ventana del art. 134 sin recortarla por la antigüedad: los meses (3 o 12) anteriores a la fecha de fin. */
const inicioNominalDeLaVentana = (entrada: EntradaDeFiniquito): string =>
  sumarDias(sumarMeses(entrada.fechaDeFin, -entrada.configuracion.mesesDelPromedioDeVacaciones), 1);

/**
 * Los meses de la ventana: exactamente 3 o 12 si la antigüedad no la recorta; si la recorta, los meses aniversario
 * completos y el mes de ingreso a días ÷ 30 (§26.7). La suma sigue prorrateada por días calendario en las orillas.
 */
function mesesDeLaVentana(entrada: EntradaDeFiniquito, ventana: { desde: string; hasta: string }): Fraccion {
  return ventana.desde === inicioNominalDeLaVentana(entrada)
    ? fraccion(entrada.configuracion.mesesDelPromedioDeVacaciones)
    : mesesDelRango(ventana);
}

/** Con saldo inicial, los recibos cuentan desde el día siguiente al corte: lo anterior sale del promedio declarado. */
function ventanaDeLosRecibos(entrada: EntradaDeFiniquito, ventana: { desde: string; hasta: string }) {
  const corte = saldoQueCubre(entrada)?.fechaDeCorte;
  return corte === undefined || corte < ventana.desde ? ventana : { desde: sumarDias(corte, 1), hasta: ventana.hasta };
}

/** Σ de una base en la ventana; con vacaciones, más la parte anterior al corte de los saldos iniciales (promedio declarado). */
function sumaDeLaVentana(
  entrada: EntradaDeFiniquito,
  datos: { ventana: { desde: string; hasta: string }; base: 'baseVacaciones' | 'extraordinario' },
): Fraccion {
  const recibos = sumaEnLaVentana(entrada.historial, {
    ...datos,
    ventana: ventanaDeLosRecibos(entrada, datos.ventana),
    cadena: entrada.cadena,
  });
  if (datos.base !== 'baseVacaciones') return recibos;
  const meses = mesesDeLaVentana(entrada, datos.ventana);
  return sumar(recibos, sumaDelSaldoEnLaVentana(entrada, { ventana: datos.ventana, meses }));
}

/**
 * El promedio diario de una base en la ventana: (Σ prorrateada ÷ meses de la ventana) ÷ 30. Con sueldo constante da
 * exactamente sueldo ÷ 30.
 */
function promedioDiario(
  entrada: EntradaDeFiniquito,
  datos: { ventana: { desde: string; hasta: string }; base: 'baseVacaciones' | 'extraordinario' },
): Fraccion {
  const suma = sumaDeLaVentana(entrada, datos);
  return entre(entre(suma, mesesDeLaVentana(entrada, datos.ventana)), fraccion(DIAS_DEL_MES_EN_LA_LIQUIDACION));
}

/**
 * La ventana del promedio: los meses (3 o 12, art. 134) anteriores a la fecha de fin; no empieza antes de la antigüedad
 * (§23.7.3 fila 7).
 */
export function ventanaDeVacaciones(entrada: EntradaDeFiniquito): { desde: string; hasta: string } {
  const bruta = inicioNominalDeLaVentana(entrada);
  return { desde: bruta > entrada.antiguedadDesde ? bruta : entrada.antiguedadDesde, hasta: entrada.fechaDeFin };
}

interface SalarioDiario {
  elegido: Fraccion;
  alternativo: Fraccion | null;
  metodo: 'salario_vigente' | 'promedio';
}

/**
 * El salario diario de las vacaciones: el promedio de lo ordinario y extraordinario de la ventana; con sueldo fijo, el
 * mayor entre ese promedio y `salario mensual ÷ 30 + promedio diario de lo extraordinario` (§23.7.3 fila 2).
 */
function salarioDiario(entrada: EntradaDeFiniquito, ventana: { desde: string; hasta: string }): SalarioDiario {
  const promedio = promedioDiario(entrada, { ventana, base: 'baseVacaciones' });
  const { salarioMensualVigente: salario, configuracion } = entrada;
  if (salario === null || configuracion.baseDeAguinaldoYBono14 === 'promedio_para_todos') {
    return { elegido: promedio, alternativo: null, metodo: 'promedio' };
  }
  const extra = promedioDiario(entrada, { ventana, base: 'extraordinario' });
  const vigente = sumar(entre(fraccion(salario), fraccion(DIAS_DEL_MES_EN_LA_LIQUIDACION)), extra);
  const elegido = mayor(vigente, promedio);
  const gana = elegido === vigente ? 'salario_vigente' : 'promedio';
  return { elegido, alternativo: gana === 'salario_vigente' ? promedio : vigente, metodo: gana };
}

/** Lo que salió de calcular las vacaciones, para armar su cómputo. */
interface VacacionesCalculadas {
  desde: string;
  dias: number;
  derecho: Fraccion;
  gozados: Fraccion;
  /** Días que quedaron sin gozar de los años de servicio completos anteriores. */
  pendientes: Fraccion;
  ventana: { desde: string; hasta: string };
  diario: ReturnType<typeof salarioDiario>;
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
    baseDeLaVentana: aEntero(sumaDeLaVentana(entrada, { ventana: v.ventana, base: 'baseVacaciones' })),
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
  };
};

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
