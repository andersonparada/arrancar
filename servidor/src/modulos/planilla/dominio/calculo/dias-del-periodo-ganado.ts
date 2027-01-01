import type { AsuetoDePlanilla } from '../asuetos-de-planilla.js';
import { cobraPorCalendario } from '../datos-de-puesto.js';
import { estaEnElRango } from './calendario-de-calculo.js';
import { sumarDias, type Periodo } from '../periodos-de-planilla.js';
import { condicionDeLaFecha, esDescanso, type CondicionQueAcredita } from './condicion-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import { estaDeGoce } from './dias-de-goce.js';
import { corteDe } from './periodo-ganado.js';
import { diasPorFecha } from './dias-por-fecha.js';
import { numeroDeTexto } from './dinero.js';
import type { NovedadDeCalculo } from './entrada.js';
import { CERO, esMenor, fraccion, mayor, menor, por, restar, sumar, type Fraccion } from './fraccion.js';

const UNO = fraccion(1);

export const parteDelAsueto = ({ medioDia }: AsuetoDePlanilla): Fraccion => (medioDia ? fraccion(1, 2) : UNO);

/** Lo que cada fecha falta (también los goces): una ausencia de varios días corre desde la suya. */
function ausentes(novedades: readonly NovedadDeCalculo[]): Map<string, Fraccion> {
  const porFecha = new Map<string, Fraccion>();
  for (const { clase, fecha, cantidad } of novedades) {
    if (clase !== 'ausencia' || cantidad === null) continue;
    let resto = numeroDeTexto(cantidad);
    for (let dia = fecha; resto.num > 0n; dia = sumarDias(dia, 1)) {
      porFecha.set(dia, sumar(porFecha.get(dia) ?? CERO, menor(resto, UNO)));
      resto = restar(resto, menor(resto, UNO));
    }
  }
  return porFecha;
}

/**
 * Cobra por calendario quien tiene solo comisión, sueldo o un mixto con sueldo por mes, quincena o semana (§24.2): sus
 * días son los laborables. Los demás, los que se anotan.
 */
function cuentaPorCalendario({ tipoDePago, unidadDelSalario }: CondicionQueAcredita): boolean {
  if (cobraPorCalendario(tipoDePago)) return true;
  return tipoDePago === 'mixto' && ['mes', 'quincena', 'semana'].includes(unidadDelSalario ?? '');
}

/** ¿En esa fecha el asueto de la comisión se paga aparte? Siempre a solo comisión; a los demás, si la empresa lo encendió. */
export function conAsuetoDeComision(fecha: string, contexto: ContextoDeCalculo): boolean {
  const condicion = condicionDeLaFecha(fecha, contexto);
  if (condicion === undefined) return false;
  return condicion.tipoDePago === 'comision' || contexto.entrada.configuracion.asuetoDeComisionConSueldo;
}

/** Los días del período dentro de la relación, hasta el corte, con asueto de comisión y fuera de un goce. */
function fechasDel({ desde, hasta }: Periodo, contexto: ContextoDeCalculo): string[] {
  const { trabajador, periodo, tramos, condicionesDeOtrasFechas, historiaDeComisiones } = contexto.entrada;
  // Sin una condición que rigiera ese día no se sabe si trabajaba.
  const conCondicion = (fecha: string) =>
    [...tramos, ...condicionesDeOtrasFechas].some((rango) => estaEnElRango(fecha, rango));
  const corte = corteDe(periodo, historiaDeComisiones?.periodosAprobados);
  const fin = [hasta, corte, trabajador.finDeLaRelacion ?? hasta].sort()[0]!;
  const fechas: string[] = [];
  const inicio = desde > trabajador.inicioDeLaRelacion ? desde : trabajador.inicioDeLaRelacion;
  for (let fecha = inicio; fecha <= fin; fecha = sumarDias(fecha, 1)) {
    const cuenta = conCondicion(fecha) && conAsuetoDeComision(fecha, contexto);
    if (cuenta && !estaDeGoce(contexto, fecha)) fechas.push(fecha);
  }
  return fechas;
}

interface Suma {
  porCalendario: Fraccion;
  anotados: Fraccion;
  /** De quien anota sus días: los que podría haber trabajado y los laborables. */
  posibles: Fraccion;
  laborables: Fraccion;
}

function sumarDiaA(suma: Suma, fecha: string, datos: DatosDeLosDias): void {
  const { contexto, faltas, anotados } = datos;
  const asueto = contexto.entrada.asuetos.find((otro) => otro.fecha === fecha);
  const libre = asueto ? parteDelAsueto(asueto) : CERO;
  const descanso = esDescanso(fecha, contexto);
  if (cuentaPorCalendario(condicionDeLaFecha(fecha, contexto)!)) {
    if (descanso) return;
    const fuera = menor(sumar(libre, faltas.get(fecha) ?? CERO), UNO);
    suma.porCalendario = sumar(suma.porCalendario, restar(UNO, fuera));
    return;
  }
  const disponible = restar(UNO, libre);
  suma.anotados = sumar(suma.anotados, menor(anotados.get(fecha)?.cuenta ?? CERO, disponible));
  suma.posibles = sumar(suma.posibles, disponible);
  if (!descanso) suma.laborables = sumar(suma.laborables, disponible);
}

interface DatosDeLosDias {
  contexto: ContextoDeCalculo;
  faltas: Map<string, Fraccion>;
  anotados: ReturnType<typeof diasPorFecha>;
}

export interface DiasDelPeriodoGanado {
  dias: Fraccion;
  /** Quien anota sus días no tiene ninguno ni se declararon. */
  sinDias: boolean;
  /** Anotados menos de la mitad de los laborables: puede que falten (umbral práctico, no legal). */
  pocos: Fraccion | null;
}

/** Los declarados, sin bajar de lo anotado ni pasar de lo posible. */
const conDeclarados = ({ anotados, posibles }: Suma, declarados: string | null): Fraccion =>
  declarados === null ? anotados : menor(mayor(numeroDeTexto(declarados), anotados), posibles);

/** El divisor del período en que se ganó: los días efectivamente trabajados (PL-COM-d). */
export function diasDelPeriodoGanado(
  periodo: Periodo,
  { contexto, declarados }: { contexto: ContextoDeCalculo; declarados: string | null },
): DiasDelPeriodoGanado {
  const { novedades, tramos } = contexto.entrada;
  const datos = { contexto, faltas: ausentes(novedades), anotados: diasPorFecha(novedades, tramos) };
  const suma: Suma = { porCalendario: CERO, anotados: CERO, posibles: CERO, laborables: CERO };
  for (const fecha of fechasDel(periodo, contexto)) sumarDiaA(suma, fecha, datos);
  const deAnotados = conDeclarados(suma, declarados);
  const porAnotar = suma.posibles.num > 0n && declarados === null;
  const pocos = porAnotar && suma.porCalendario.num === 0n && esMenor(por(suma.anotados, fraccion(2)), suma.laborables);
  return {
    dias: sumar(suma.porCalendario, deAnotados),
    sinDias: suma.posibles.num > 0n && sumar(suma.porCalendario, deAnotados).num === 0n,
    pocos: pocos && suma.anotados.num > 0n ? suma.anotados : null,
  };
}
