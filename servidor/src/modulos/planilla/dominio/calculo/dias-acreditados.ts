import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango, finDeLaSemana, inicioDeLaSemana } from './calendario-de-calculo.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { devengadoDeLaSemana, pagaAsueto, type Devengado } from './devengado.js';
import { diasPorFecha } from './dias-por-fecha.js';
import { numeroDeTexto } from './dinero.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import {
  aEntero,
  CERO,
  entre,
  esMenor,
  fraccion,
  menor,
  por,
  restar,
  sumaDe,
  sumar,
  type Fraccion,
} from './fraccion.js';
import { tarifaDelPermiso } from './permisos-con-goce.js';
import { valorDelAsueto } from './valor-del-asueto.js';

/** Lo que cuenta para el séptimo de una semana (PL-DESC-a, punto 1). */
export interface SemanaAcreditada {
  /** Días trabajados, de asueto y de permiso con goce, sin pasar de uno por fecha. */
  dias: Fraccion;
  /** Sin trabajo ni permiso no hay séptimo, aunque haya asuetos. */
  huboTrabajoOPermiso: boolean;
  /** Asuetos y permisos que entran en la base, cada uno redondeado al centavo. */
  dinero: number;
}

interface PedidoDeSemana {
  inicio: string;
  devengado: Devengado;
  contexto: ContextoDeCalculo;
}

type PorFecha = ReadonlyMap<string, Fraccion>;

const UN_DIA = fraccion(1);

/** El descanso son los últimos 7 − divisor días de la semana según la fecha ancla. */
function esDescanso(fecha: string, { entrada }: ContextoDeCalculo): boolean {
  const inicio = inicioDeLaSemana(fecha, entrada.fechaAncla);
  return fecha >= sumarDias(inicio, entrada.configuracion.septimoDiasDeLaSemana);
}

/**
 * ¿La fecha cuenta para el séptimo de esta planilla? En la ordinaria, desde el inicio del período tiene que caer en un
 * tramo: lo demás es de otro grupo de pago o posterior al fin. La complementaria compara contra lo que ya pagaron todos los
 * grupos, así que cuenta todo lo del período que esté dentro de la relación. Antes del período, en las dos, basta la relación.
 */
function enLaRelacion(fecha: string, { entrada }: ContextoDeCalculo): boolean {
  const { periodo, complementaria, tramos, trabajador } = entrada;
  if (!complementaria && fecha >= periodo.desde) return tramos.some((tramo) => estaEnElRango(fecha, tramo));
  const { inicioDeLaRelacion, finDeLaRelacion } = trabajador;
  if (fecha > periodo.hasta) return false;
  return fecha >= inicioDeLaRelacion && (finDeLaRelacion === null || fecha <= finDeLaRelacion);
}

/** Lo que cada asueto de la semana acredita en su fecha y lo que suma a la base: nunca en el descanso ni sobre lo trabajado. */
function asuetosDeLaSemana({ inicio, devengado, contexto }: PedidoDeSemana, trabajo: PorFecha) {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const dias = new Map<string, Fraccion>();
  let dinero = 0;
  for (const asueto of contexto.entrada.asuetos) {
    const { fecha } = asueto;
    if (!estaEnElRango(fecha, semana) || !enLaRelacion(fecha, contexto) || esDescanso(fecha, contexto)) continue;
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
    if (tramo === undefined || !pagaAsueto(tramo.condicion)) continue;
    const { parte, monto } = valorDelAsueto({ asueto, tramo, devengado, contexto });
    const acreditado = menor(parte, restar(UN_DIA, trabajo.get(fecha) ?? CERO));
    dias.set(fecha, acreditado);
    dinero += aEntero(por(fraccion(monto), entre(acreditado, parte)));
  }
  return { dias, dinero };
}

/** La parte del día que ya cubre un asueto que la condición paga. */
function asuetoPagado(fecha: string, { entrada }: ContextoDeCalculo): Fraccion {
  const asueto = entrada.asuetos.find((candidato) => candidato.fecha === fecha);
  const tramo = tramoDeLaFecha(entrada.tramos, fecha);
  if (asueto === undefined || tramo === undefined || !pagaAsueto(tramo.condicion)) return CERO;
  return asueto.medioDia ? fraccion(1, 2) : UN_DIA;
}

/**
 * Un permiso de varios días se reparte por fechas seguidas desde la suya; ni el descanso ni lo que ya cubre un asueto
 * pagado lo gastan. El de un día o menos se queda en su fecha: moverlo podría tapar una falta.
 */
function repartoDelPermiso({ fecha, cantidad }: NovedadDeCalculo, contexto: ContextoDeCalculo) {
  const reparto: [string, Fraccion][] = [];
  let resto = numeroDeTexto(cantidad ?? '0');
  const deVariosDias = esMenor(UN_DIA, resto);
  for (let dia = fecha; resto.num > 0n; dia = sumarDias(dia, 1)) {
    if (dia !== fecha && esDescanso(dia, contexto)) continue;
    const libre = deVariosDias ? restar(UN_DIA, asuetoPagado(dia, contexto)) : UN_DIA;
    const parte = menor(libre, resto);
    reparto.push([dia, parte]);
    resto = restar(resto, parte);
  }
  return reparto;
}

/** El permiso con goce de cada fecha de la semana, de todas las novedades que el cálculo conoce. */
function permisosPorFecha({ inicio, contexto }: PedidoDeSemana): PorFecha {
  const { novedades, novedadesPrevias, yaPagado, configuracion } = contexto.entrada;
  const porFecha = new Map<string, Fraccion>();
  if (!configuracion.permisoConGoceAcredita) return porFecha;
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const permisos = [...novedadesPrevias, ...yaPagado.novedades, ...novedades].filter(
    ({ motivoDeAusencia }) => motivoDeAusencia === 'permiso_con_goce',
  );
  for (const [fecha, parte] of permisos.flatMap((permiso) => repartoDelPermiso(permiso, contexto))) {
    if (!estaEnElRango(fecha, semana) || !enLaRelacion(fecha, contexto)) continue;
    porFecha.set(fecha, sumar(porFecha.get(fecha) ?? CERO, parte));
  }
  return porFecha;
}

/** Lo que el permiso acredita en cada fecha y lo que suma a la base, redondeado por tramo como su línea. */
function permisosDeLaSemana(pedido: PedidoDeSemana, ocupado: (fecha: string) => Fraccion) {
  const { contexto } = pedido;
  const porTramo = new Map<TramoDeCalculo, Fraccion>();
  const dias: Fraccion[] = [];
  for (const [fecha, permiso] of permisosPorFecha(pedido)) {
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
    if (tramo === undefined || tramo.condicion.tipoDePago === 'sueldo') continue;
    const acreditado = menor(permiso, restar(UN_DIA, menor(UN_DIA, ocupado(fecha))));
    dias.push(acreditado);
    porTramo.set(tramo, sumar(porTramo.get(tramo) ?? CERO, acreditado));
  }
  const dinero = [...porTramo].reduce((suma, [tramo, partes]) => {
    const tarifa = tarifaDelPermiso(tramo, contexto.convencion);
    return tarifa === null ? suma : suma + aEntero(por(tarifa.centavos, partes));
  }, 0);
  return { dias, dinero };
}

/** Días acreditados de la semana: lo trabajado, los asuetos fuera del descanso y el permiso con goce. */
export function acreditadosDeLaSemana(pedido: PedidoDeSemana): SemanaAcreditada {
  const { inicio, devengado, contexto } = pedido;
  const novedades = devengadoDeLaSemana(inicio, devengado.valuadas).map(({ novedad }) => novedad);
  const trabajo = new Map([...diasPorFecha(novedades, contexto.entrada.tramos)].map(([f, d]) => [f, d.cuenta]));
  const asuetos = asuetosDeLaSemana(pedido, trabajo);
  const permisos = permisosDeLaSemana(pedido, (fecha) =>
    sumar(trabajo.get(fecha) ?? CERO, asuetos.dias.get(fecha) ?? CERO),
  );
  const trabajados = sumaDe([...trabajo.values()]);
  const conGoce = sumaDe(permisos.dias);
  return {
    dias: sumaDe([trabajados, conGoce, ...asuetos.dias.values()]),
    huboTrabajoOPermiso: trabajados.num > 0n || conGoce.num > 0n,
    dinero: asuetos.dinero + permisos.dinero,
  };
}
