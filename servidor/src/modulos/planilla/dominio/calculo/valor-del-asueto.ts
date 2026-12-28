import { sumarDias } from '../periodos-de-planilla.js';
import { inicioDeLaSemana } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { devengadoDeLaSemana, type Devengado } from './devengado.js';
import { diarioDelGoceDe } from './dias-de-goce.js';
import { deCentavosEnteros } from './dinero.js';
import type { AsuetoDeCalculo, NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { aEntero, esMenor, fraccion, por, type Fraccion } from './fraccion.js';
import { proporcionDeLaJornada } from './jornada-parcial.js';
import { promedioDeLaSemana } from './promedio-de-la-semana.js';
import { salarioDiario } from './tarifas.js';

export interface ValorDelAsueto {
  /** Un día o medio. */
  parte: Fraccion;
  /** El salario diario con que se paga, ya con el piso del mínimo. */
  diario: Fraccion;
  /** Lo que vale el asueto (centavos). */
  monto: number;
  /** Lo que hay que decir del mínimo de su fecha. */
  aviso: 'asueto_al_minimo' | 'asueto_bajo_el_minimo' | null;
}

/** De qué asueto se trata y con qué se calcula. */
interface PedidoDeAsueto {
  asueto: Pick<AsuetoDeCalculo, 'fecha' | 'medioDia' | 'minimoDiario'>;
  tramo: TramoDeCalculo;
  devengado: Devengado;
  contexto: ContextoDeCalculo;
}

/**
 * El promedio diario de la semana anterior al asueto (CT art. 129): el salario de las fechas que cuentan entre esas
 * fechas (`promedio-de-la-semana`). Si no trabajó esa semana, el diario de su goce si estuvo de vacaciones, y si no el de
 * la condición; sin salario (destajo puro), no hay con qué promediar y el promedio es cero. El sueldo semanal usa siempre
 * el de su condición.
 */
function promedioDiario({ tramo, devengado, contexto }: PedidoDeAsueto, inicio: string) {
  const { tipoDePago } = tramo.condicion;
  const delTrabajo =
    tipoDePago === 'sueldo'
      ? null
      : promedioDeLaSemana({ inicio, devengado, contexto, soloVariable: tieneSueldoFijo(tramo) });
  const delGoce = delTrabajo ?? diarioDelUltimoGoce(inicio, contexto);
  return delGoce ?? salarioDiario(tramo.condicion, contexto.convencion) ?? fraccion(0);
}

/** El salario diario del último día de goce de la semana que empieza en `inicio`, si tuvo alguno (CT art. 129). */
function diarioDelUltimoGoce(inicio: string, contexto: ContextoDeCalculo): Fraccion | undefined {
  for (let dia = 6; dia >= 0; dia--) {
    const diario = diarioDelGoceDe(contexto, sumarDias(inicio, dia));
    // A quien cobra sueldo no se le calcula el diario del goce (llega en cero): su asueto usa el de la condición.
    if (diario && diario.num > 0n) return diario;
  }
  return undefined;
}

/** El mixto con «Sueldo ordinario» cobra el asueto dentro del sueldo: aquí solo se paga su parte variable (D22-6). */
const tieneSueldoFijo = ({ condicion, asignados }: TramoDeCalculo): boolean =>
  condicion.tipoDePago === 'mixto' &&
  asignados.some(
    ({ concepto }) => concepto.naturaleza === 'salario_ordinario' && concepto.formaDeCalculo === 'monto_fijo',
  );

/** El mínimo de un día de su fecha, proporcional a la jornada; `null` si no se sabe o no le toca. */
function minimoDelAsueto({ asueto, tramo }: PedidoDeAsueto): Fraccion | null {
  if (typeof asueto.minimoDiario !== 'number' || tieneSueldoFijo(tramo)) return null;
  return por(deCentavosEnteros(asueto.minimoDiario), proporcionDeLaJornada(tramo.condicion));
}

/** ¿Alcanza a la persona `planilla.minimo.complemento`? Quien cobra sueldo nunca recibe complemento. */
function cubreElComplemento({ tramo, contexto }: PedidoDeAsueto, anterior: NovedadDeCalculo[]): boolean {
  const { tipoDePago } = tramo.condicion;
  const { complementoAlMinimo } = contexto.entrada.configuracion;
  if (tipoDePago === 'sueldo' || complementoAlMinimo === 'apagado') return false;
  if (complementoAlMinimo === 'todos') return true;
  return tipoDePago === 'destajo' || anterior.some(({ clase }) => clase !== 'dias');
}

/**
 * Lo que vale un asueto: el promedio de la semana anterior, nunca bajo el mínimo de su fecha donde el complemento al
 * mínimo cubre a la persona (PL-DESC-a, punto 1b); donde no la cubre, solo se avisa. La mitad si es medio día.
 */
export function valorDelAsueto(pedido: PedidoDeAsueto): ValorDelAsueto {
  const { asueto, devengado, contexto } = pedido;
  const inicio = sumarDias(inicioDeLaSemana(asueto.fecha, contexto.entrada.fechaAncla), -7);
  const anterior = devengadoDeLaSemana(inicio, devengado.valuadas).map(({ novedad }) => novedad);
  const promedio = promedioDiario(pedido, inicio);
  const parte = asueto.medioDia ? fraccion(1, 2) : fraccion(1);
  const minimo = minimoDelAsueto(pedido);
  const bajo = minimo !== null && esMenor(promedio, minimo);
  const sube = bajo && cubreElComplemento(pedido, anterior);
  const diario = sube ? minimo : promedio;
  const aviso = bajo ? (sube ? 'asueto_al_minimo' : 'asueto_bajo_el_minimo') : null;
  return { parte, diario, monto: aEntero(por(diario, parte)), aviso };
}
