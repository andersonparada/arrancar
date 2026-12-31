import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { entre, fraccion, mayor, menor, por, sumar, type Fraccion } from '../fraccion.js';
import { sumaDelFiniquito } from './comisiones-de-la-ventana.js';
import { diasDelRango } from './fechas.js';
import { sumaEnLaVentana } from './promedios.js';
import { salarioOrdinarioMensual } from './salario-ordinario-mensual.js';
import { salarioMensualEn } from './salario-por-fecha.js';
import type { AporteDelSaldo } from './saldo-inicial.js';
import { suspendidasDe, suspensionDelPeriodo, type SuspensionDelPeriodo } from './suspension-del-periodo.js';
import { diasDeLosRangos, rangosLaborados } from './tiempo-laborado.js';
import type { EntradaDeFiniquito, MetodoDeComputo } from './tipos.js';

const MESES_DEL_DIVISOR = 12;

export interface Candidatos {
  elegido: Fraccion;
  alternativo: Fraccion | null;
  metodo: MetodoDeComputo;
}

/** Lo que decide la base de un período: lo sumado, el salario que rigió y el tiempo laborado y suspendido. */
interface DatosDeLaBase {
  suma: Fraccion;
  salario: number | null;
  /** 1 si la relación cubre el período completo; si no, `min(días ÷ divisor, 1)`: nunca más del 100 %. */
  factor: Fraccion;
  /** D y S: días de relación en el período y, de ellos, los suspendidos. */
  dias: number;
  suspendidos: number;
}

/**
 * Sin sueldo fijo: lo sumado ÷ 12, repartido sin los días suspendidos (Σ × D ÷ (D − S) ÷ 12). Si todo el tiempo estuvo
 * suspendido no hay qué promediar: vale el último salario ordinario mensual por el factor del período.
 */
function doceava(datos: DatosDeLaBase, entrada: EntradaDeFiniquito): Fraccion {
  const promedio = entre(datos.suma, fraccion(MESES_DEL_DIVISOR));
  if (datos.suspendidos === 0) return promedio;
  const trabajados = datos.dias - datos.suspendidos;
  if (trabajados > 0) return por(promedio, fraccion(datos.dias, trabajados));
  return por(salarioOrdinarioMensual(entrada), datos.factor);
}

/**
 * El monto base del período antes del porcentaje (§23.7.3 fila 2). Con sueldo fijo, el mayor entre el salario del período
 * por su factor y el promedio (Σ de la base ordinaria ÷ 12); con jornal, destajo o mixto, el promedio sin suspensiones.
 */
function escogerLaBase(datos: DatosDeLaBase, entrada: EntradaDeFiniquito): Candidatos {
  if (datos.salario === null) return { elegido: doceava(datos, entrada), alternativo: null, metodo: 'doceava' };
  const promedio = entre(datos.suma, fraccion(MESES_DEL_DIVISOR));
  if (entrada.configuracion.baseDeAguinaldoYBono14 === 'promedio_para_todos') {
    return { elegido: promedio, alternativo: null, metodo: 'promedio' };
  }
  const vigente = por(fraccion(datos.salario), datos.factor);
  const elegido = mayor(vigente, promedio);
  const gana = elegido === vigente ? 'salario_vigente' : 'promedio';
  return { elegido, alternativo: gana === 'salario_vigente' ? promedio : vigente, metodo: gana };
}

/** El factor del salario: 1 con el período completo; si no, los días ÷ divisor, con tope de 1 (Decretos 42-92 y 76-78). */
function factorDelPeriodo(dias: number, datos: { completo: boolean; divisorAnual: number }): Fraccion {
  const uno = fraccion(1);
  return datos.completo ? uno : menor(fraccion(dias, datos.divisorAnual), uno);
}

/** Con saldo inicial del período, los recibos cuentan desde el día siguiente al corte: lo anterior ya está en el saldo. */
const desdeDeLosRecibos = (ventana: Periodo, saldo: AporteDelSaldo | null): string => {
  if (saldo === null || saldo.cerrado) return ventana.desde;
  const siguiente = sumarDias(saldo.fechaDeCorte, 1);
  return siguiente > ventana.desde ? siguiente : ventana.desde;
};

export interface BaseDelPeriodo {
  ventana: Periodo;
  /** Días de relación en el período, sin los huecos de la cadena. */
  dias: number;
  suma: Fraccion;
  base: Candidatos;
  suspension: SuspensionDelPeriodo;
}

interface RangosDelPeriodo {
  prestacion: 'aguinaldo' | 'bono_14';
  completo: Periodo;
  computo: Periodo;
  saldo: AporteDelSaldo | null;
}

/**
 * La base de un período: la ventana de recibos (el período, o hasta la fecha de fin si aún corre), los días laborados y
 * suspendidos, y el monto base con el salario que rigió al cierre de la ventana (el de hoy solo vale para el período en
 * curso).
 */
export function baseDelPeriodo(entrada: EntradaDeFiniquito, rangos: RangosDelPeriodo): BaseDelPeriodo {
  const { completo, computo, saldo } = rangos;
  const hasta = completo.hasta < entrada.fechaDeFin ? completo.hasta : entrada.fechaDeFin;
  const ventana = { desde: completo.desde, hasta };
  const desde = desdeDeLosRecibos(ventana, saldo);
  const recibos = sumaEnLaVentana(entrada.historial, {
    ventana: { desde, hasta },
    base: 'baseOrdinaria',
    cadena: entrada.cadena,
    suspendidas: suspendidasDe(entrada),
  });
  const anotado = sumaDelFiniquito(entrada, { ventana: { desde, hasta }, base: 'baseOrdinaria' });
  const suma = sumar(sumar(recibos, anotado), fraccion(saldo?.base ?? 0));
  const laborados = rangosLaborados(computo, entrada.cadena);
  const dias = diasDeLosRangos(laborados);
  const factor = factorDelPeriodo(dias, {
    completo: dias === diasDelRango(completo),
    divisorAnual: entrada.configuracion.divisorAnual,
  });
  const suspension = suspensionDelPeriodo(entrada, { prestacion: rangos.prestacion, laborados, saldo });
  const salario = salarioMensualEn(entrada, hasta);
  const datos = { suma, salario, factor, dias, suspendidos: suspension.dias };
  return { ventana, dias, suma, base: escogerLaBase(datos, entrada), suspension };
}
