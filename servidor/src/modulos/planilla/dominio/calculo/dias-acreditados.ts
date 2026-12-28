import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango, finDeLaSemana } from './calendario-de-calculo.js';
import { condicionDeLaFecha, cuentaParaLaSemana, esDescanso, pagaAparteElAsueto } from './condicion-de-la-fecha.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { devengadoDeLaSemana, type Devengado } from './devengado.js';
import { diarioDelGoceDe, estaDeGoce } from './dias-de-goce.js';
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
import { suspendeElAsueto } from './incapacidad.js';
import { tarifaDelPermiso } from './permisos-con-goce.js';
import { primerosDiasDeLaSemana } from './primer-dia.js';
import { devengadoDeSusSemanas } from './semanas-de-otro-grupo.js';
import { valorDelAsueto } from './valor-del-asueto.js';

/** Lo que cuenta para el séptimo de una semana (PL-DESC-a, punto 1). */
export interface SemanaAcreditada {
  /** Días trabajados, de asueto y de permiso con goce, sin pasar de uno por fecha. */
  dias: Fraccion;
  /** Sin trabajo ni permiso no hay séptimo, aunque haya asuetos de ley; el que concede la empresa sí cuenta. */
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

/** El asueto dentro del goce se paga en él: aquí cuenta como un día más de goce. */
const acreditaAsueto = (fecha: string, contexto: ContextoDeCalculo): boolean =>
  cuentaParaLaSemana(fecha, contexto) &&
  !esDescanso(fecha, contexto) &&
  !estaDeGoce(contexto, fecha) &&
  !suspendeElAsueto(fecha, contexto);

/** El día que concedió la empresa y que de verdad acredita algo. */
const acreditaPorConcesion = ({ concedido }: { concedido?: boolean }, acreditado: Fraccion): boolean =>
  concedido === true && acreditado.num > 0n;

/** Lo que cada asueto de la semana acredita en su fecha y lo que suma a la base: nunca en el descanso ni sobre lo trabajado. */
function asuetosDeLaSemana({ inicio, devengado, contexto }: PedidoDeSemana, trabajo: PorFecha) {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const dias = new Map<string, Fraccion>();
  let dinero = 0;
  let concedido = false;
  for (const asueto of contexto.entrada.asuetos) {
    const { fecha } = asueto;
    if (!estaEnElRango(fecha, semana) || !acreditaAsueto(fecha, contexto)) continue;
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
    if (tramo === undefined || !pagaAparteElAsueto(fecha, contexto)) continue;
    const { parte, monto } = valorDelAsueto({ asueto, tramo, devengado, contexto });
    const acreditado = menor(parte, restar(UN_DIA, trabajo.get(fecha) ?? CERO));
    dias.set(fecha, acreditado);
    concedido ||= acreditaPorConcesion(asueto, acreditado);
    dinero += aEntero(por(fraccion(monto), entre(acreditado, parte)));
  }
  return { dias, dinero, concedido };
}

/** La parte del día que ya cubre un asueto que la condición paga. */
function asuetoPagado(fecha: string, contexto: ContextoDeCalculo): Fraccion {
  const asueto = contexto.entrada.asuetos.find((candidato) => candidato.fecha === fecha);
  if (asueto === undefined || !pagaAparteElAsueto(fecha, contexto) || suspendeElAsueto(fecha, contexto)) return CERO;
  return asueto.medioDia ? fraccion(1, 2) : UN_DIA;
}

/**
 * Una ausencia de varios días se reparte por fechas seguidas desde la suya; ni el descanso ni lo que ya cubre un asueto
 * pagado la gastan. La de un día o menos se queda en su fecha: moverla podría tapar una falta.
 */
export function repartoDeLaAusencia({ fecha, cantidad }: NovedadDeCalculo, contexto: ContextoDeCalculo) {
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
  for (const [fecha, parte] of permisos.flatMap((permiso) => repartoDeLaAusencia(permiso, contexto))) {
    if (!estaEnElRango(fecha, semana) || !cuentaParaLaSemana(fecha, contexto)) continue;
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
    if (tramo === undefined || condicionDeLaFecha(fecha, contexto)?.tipoDePago === 'sueldo') continue;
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

/** Los días de goce de la semana que no son descanso: acreditan y su pago entra en la base del séptimo. */
function gocesDeLaSemana({ inicio, contexto }: PedidoDeSemana) {
  const dias: Fraccion[] = [];
  let dinero = fraccion(0);
  for (let dia = 0; dia < 7; dia++) {
    const fecha = sumarDias(inicio, dia);
    const diario = diarioDelGoceDe(contexto, fecha);
    if (!diario || esDescanso(fecha, contexto) || !cuentaParaLaSemana(fecha, contexto)) continue;
    dias.push(UN_DIA);
    dinero = sumar(dinero, diario);
  }
  return { dias, dinero: aEntero(dinero) };
}

/** Días acreditados de la semana: lo trabajado, asuetos, permiso con goce, primer día de incapacidad y vacaciones. */
export function acreditadosDeLaSemana(pedido: PedidoDeSemana): SemanaAcreditada {
  const { inicio, devengado, contexto } = pedido;
  const { valuadas } = devengadoDeSusSemanas(devengado, contexto);
  const novedades = devengadoDeLaSemana(inicio, valuadas).map(({ novedad }) => novedad);
  const trabajo = new Map([...diasPorFecha(novedades, contexto.entrada.tramos)].map(([f, d]) => [f, d.cuenta]));
  const asuetos = asuetosDeLaSemana(pedido, trabajo);
  const permisos = permisosDeLaSemana(pedido, (fecha) =>
    sumar(trabajo.get(fecha) ?? CERO, asuetos.dias.get(fecha) ?? CERO),
  );
  const goces = gocesDeLaSemana(pedido);
  const primeros = primerosDiasDeLaSemana(inicio, devengado, contexto);
  const trabajados = sumaDe([...trabajo.values()]);
  const conGoce = sumaDe([...permisos.dias, ...primeros.map(({ parte }) => parte)]);
  return {
    dias: sumaDe([trabajados, conGoce, ...asuetos.dias.values(), ...goces.dias]),
    // El día que la empresa concede cuenta como un permiso con goce: con la semana cerrada entera hay séptimo.
    huboTrabajoOPermiso: asuetos.concedido || trabajados.num > 0n || conGoce.num > 0n || goces.dias.length > 0,
    dinero: primeros.reduce((suma, { monto }) => suma + monto, asuetos.dinero + permisos.dinero + goces.dinero),
  };
}
