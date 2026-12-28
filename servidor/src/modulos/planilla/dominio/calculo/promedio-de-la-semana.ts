/**
 * El promedio diario de una semana para el asueto y el día que se le parece (CT art. 129): todo el salario ordinario y
 * extraordinario de las fechas que cuentan entre el número de esas fechas; cada pago se suma una vez y cada fecha cuenta
 * como máximo un día. Es la misma base y los mismos días del séptimo, más el descanso trabajado.
 */
import { CLASE_EN_DESCANSO } from '../datos-de-novedad.js';
import { finDeLaSemana } from './calendario-de-calculo.js';
import { cuentaParaLaSemana, esDescanso } from './condicion-de-la-fecha.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { baseDeLaSemana, devengadoDeLaSemana, pagaSeptimo, type Devengado } from './devengado.js';
import { acreditadosDeLaSemana, type DetalleDeLaSemana } from './dias-acreditados.js';
import { segunLaFalta } from './falta-injustificada.js';
import { aEntero, CERO, entre, fraccion, menor, por, restar, sumaDe, sumar, type Fraccion } from './fraccion.js';
import { septimoDeLaSemana } from './septimo.js';
import { devengadoDeSusSemanas } from './semanas-de-otro-grupo.js';

interface PedidoDePromedio {
  inicio: string;
  devengado: Devengado;
  contexto: ContextoDeCalculo;
  /** El mixto con sueldo fijo: solo entra la parte variable, sin permisos ni vacaciones, que llevan el fijo. */
  soloVariable: boolean;
}

const UN_DIA = fraccion(1);

/** Lo que ya pagó de la fecha una planilla aprobada manda sobre lo calculado; dentro del período, lo mayor de los dos. */
function loQueVale(pagado: number | undefined, calculado: number, anterior: boolean): number {
  if (pagado === undefined) return calculado;
  return anterior ? pagado : Math.max(pagado, calculado);
}

/**
 * Los asuetos de la semana con lo que valen. El que no vale nada (destajo sin con qué promediar) queda fuera de la suma y
 * del divisor.
 */
function asuetosQueValen({ asuetos }: DetalleDeLaSemana, { entrada }: ContextoDeCalculo) {
  return asuetos.flatMap(({ fecha, parte, acreditado, monto }) => {
    const pagado = entrada.yaPagado.asuetoPorFecha.get(fecha);
    const entero = loQueVale(pagado, monto, fecha < entrada.periodo.desde);
    const dinero = aEntero(por(fraccion(entero), entre(acreditado, parte)));
    return dinero > 0 ? [{ fecha, dinero, dias: acreditado }] : [];
  });
}

/** El séptimo que le toca a la semana según lo que se sabe de ella (0 si no lo gana). */
function septimoCalculado({ inicio, devengado, contexto }: PedidoDePromedio): number {
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, finDeLaSemana(inicio));
  if (tramo === undefined || !pagaSeptimo(tramo.condicion)) return 0;
  const completo = septimoDeLaSemana(inicio, devengado, contexto);
  if (completo === null) return 0;
  return segunLaFalta({ inicio, devengado, contexto, condicion: tramo.condicion }, completo).septimo.monto;
}

/** El séptimo de la semana, pagado o por pagar: entra cuando el descanso se trabajó. */
function septimoDelDescansoTrabajado(pedido: PedidoDePromedio): number {
  const { inicio, contexto } = pedido;
  const pagado = contexto.entrada.yaPagado.septimo.get(inicio)?.monto;
  const anterior = finDeLaSemana(inicio) < contexto.entrada.periodo.desde;
  if (pagado !== undefined && anterior) return pagado;
  return loQueVale(pagado, septimoCalculado(pedido), anterior);
}

/** Las fechas de la semana con horas con recargo (asueto o descanso trabajado). */
function fechasConRecargo({ inicio, devengado, contexto }: PedidoDePromedio): string[] {
  const { valuadas } = devengadoDeSusSemanas(devengado, contexto);
  const conRecargo = devengadoDeLaSemana(inicio, valuadas)
    .map(({ novedad }) => novedad)
    .filter(({ clase, fecha }) => clase === CLASE_EN_DESCANSO && cuentaParaLaSemana(fecha, contexto));
  return [...new Set(conRecargo.map(({ fecha }) => fecha))];
}

/** La fecha trabajada con recargo cuenta un día entero: lo que le falte a lo que ya contó. */
function diasDelRecargo(recargos: readonly string[], contados: ReadonlyMap<string, Fraccion>): Fraccion {
  return sumaDe(recargos.map((fecha) => restar(UN_DIA, menor(UN_DIA, contados.get(fecha) ?? CERO))));
}

/** El salario y las fechas de la semana. */
function sumaYDias(pedido: PedidoDePromedio, detalle: DetalleDeLaSemana, recargos: readonly string[]) {
  const { inicio, devengado, contexto, soloVariable } = pedido;
  const asuetos = asuetosQueValen(detalle, contexto);
  const contados = new Map(detalle.trabajo);
  for (const { fecha, dias } of asuetos) contados.set(fecha, sumar(contados.get(fecha) ?? CERO, dias));
  const conPago = soloVariable ? { dias: [], dinero: 0 } : detalle.conPago;
  const descanso = recargos.some((fecha) => esDescanso(fecha, contexto));
  const trabajado = baseDeLaSemana(inicio, devengadoDeSusSemanas(devengado, contexto));
  const suma = asuetos.reduce((total, { dinero }) => total + dinero, trabajado + conPago.dinero);
  return {
    suma: suma + (descanso ? septimoDelDescansoTrabajado(pedido) : 0),
    dias: sumaDe([
      ...detalle.trabajo.values(),
      ...asuetos.map(({ dias }) => dias),
      ...conPago.dias,
      diasDelRecargo(recargos, contados),
    ]),
  };
}

/** `null` si en la semana no hubo trabajo con qué promediar: ni días ni horas con recargo, o sin salario. */
export function promedioDeLaSemana(pedido: PedidoDePromedio): Fraccion | null {
  const { inicio, devengado, contexto } = pedido;
  if (baseDeLaSemana(inicio, devengadoDeSusSemanas(devengado, contexto)) <= 0) return null;
  const { detalle } = acreditadosDeLaSemana({ inicio, devengado, contexto });
  const recargos = fechasConRecargo(pedido);
  if (recargos.length === 0 && sumaDe([...detalle.trabajo.values()]).num === 0n) return null;
  const { suma, dias } = sumaYDias(pedido, detalle, recargos);
  return dias.num > 0n ? entre(fraccion(suma), dias) : null;
}
