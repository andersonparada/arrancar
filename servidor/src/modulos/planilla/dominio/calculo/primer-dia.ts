import { estaEnElRango, finDeLaSemana } from './calendario-de-calculo.js';
import { cuentaParaLaSemana, esDescanso } from './condicion-de-la-fecha.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { pagaAsueto, type Devengado } from './devengado.js';
import { estaDeGoce } from './dias-de-goce.js';
import { diasPorFecha } from './dias-por-fecha.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { aEntero, aTexto, type Fraccion } from './fraccion.js';
import { ausenciaCubre, diasQueAbarca, empiezaIncapacidad, novedadesConocidas } from './incapacidad.js';
import { lineaDe, sinLineas, sumarDiasAlTramo, type LineasConDias } from './lineas.js';
import { novedadesPagables } from './lineas-de-novedades.js';
import type { AvisoDeRecibo } from './salida.js';
import { valorDelAsueto, type ValorDelAsueto } from './valor-del-asueto.js';

export const CONCEPTO_DEL_PRIMER_DIA = 'primer_dia_de_incapacidad';

/** Lo que el patrono debe del día en que empieza una incapacidad, y en qué tramo cae. */
interface PrimerDia {
  fecha: string;
  tramo: TramoDeCalculo;
  /** Un día, o el medio que no cubre un medio asueto. */
  valor: ValorDelAsueto;
}

/** Los días en que empieza una racha, uno por fecha, con la novedad que la abre. */
function inicios(novedades: readonly NovedadDeCalculo[], todas: readonly NovedadDeCalculo[]) {
  const porFecha = new Map<string, NovedadDeCalculo>();
  for (const novedad of novedades) {
    if (novedad.motivoDeAusencia !== 'suspension_igss' || !empiezaIncapacidad(novedad.fecha, todas)) continue;
    porFecha.set(novedad.fecha, novedad);
  }
  return [...porFecha.values()];
}

/** ¿Ese día ya lleva trabajo, permiso con goce o vacaciones pagadas? Entonces no se suma otro. */
function yaTienePago(fecha: string, contexto: ContextoDeCalculo): boolean {
  const conocidas = novedadesConocidas(contexto);
  const delDia = conocidas.filter((novedad) => novedad.fecha === fecha);
  const trabajo = diasPorFecha(delDia, contexto.entrada.tramos).get(fecha);
  const permiso = conocidas.some(
    (novedad) => novedad.motivoDeAusencia === 'permiso_con_goce' && ausenciaCubre(novedad, fecha),
  );
  return (trabajo !== undefined && trabajo.cuenta.num > 0n) || permiso || estaDeGoce(contexto, fecha);
}

/** La parte del día que el asueto de esa fecha, si la condición lo paga aparte, deja sin pagar. */
function parteSinAsueto(fecha: string, tramo: TramoDeCalculo, contexto: ContextoDeCalculo): 0 | 1 | 2 {
  const asueto = contexto.entrada.asuetos.find((candidato) => candidato.fecha === fecha);
  if (asueto === undefined || !pagaAsueto(tramo.condicion)) return 2;
  return asueto.medioDia ? 1 : 0;
}

interface Pedido {
  novedad: NovedadDeCalculo;
  devengado: Devengado;
  contexto: ContextoDeCalculo;
}

/**
 * El primer día de quien no cobra sueldo (a sueldo fijo no se rebaja), con el cálculo del asueto: el promedio de la semana
 * anterior, con el piso del mínimo donde el complemento cubre a la persona. `null` si ese día no se debe aparte.
 */
function primerDiaDe({ novedad, devengado, contexto }: Pedido): PrimerDia | null {
  const { fecha, minimoDiario } = novedad;
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
  if (tramo === undefined || tramo.condicion.tipoDePago === 'sueldo' || yaTienePago(fecha, contexto)) return null;
  const medios = parteSinAsueto(fecha, tramo, contexto);
  if (medios === 0 || esDescanso(fecha, contexto)) return null;
  const asueto = { fecha, medioDia: medios === 1, minimoDiario };
  return { fecha, tramo, valor: valorDelAsueto({ asueto, tramo, devengado, contexto }) };
}

/** Lo que hay que avisar del día que no sale como línea aparte: que cayó en descanso o que no hay con qué calcularlo. */
function avisoSinLinea({ novedad, devengado, contexto }: Pedido): AvisoDeRecibo | null {
  const { fecha } = novedad;
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
  if (tramo === undefined || tramo.condicion.tipoDePago === 'sueldo' || yaTienePago(fecha, contexto)) return null;
  const asueto = contexto.entrada.asuetos.find((candidato) => candidato.fecha === fecha);
  if (asueto === undefined || !pagaAsueto(tramo.condicion)) {
    return esDescanso(fecha, contexto) ? { codigo: 'primer_dia_en_descanso', detalle: fecha } : null;
  }
  const sinValor = valorDelAsueto({ asueto, tramo, devengado, contexto }).monto === 0;
  return sinValor ? { codigo: 'primer_dia_sin_calcular', detalle: fecha } : null;
}

/** Los primeros días que esta planilla debe: los de sus novedades pendientes que ninguna otra planilla pagó ni tomó. */
function porPagar(contexto: ContextoDeCalculo): NovedadDeCalculo[] {
  const { yaPagado } = contexto.entrada;
  const tomada = (novedad: NovedadDeCalculo) =>
    yaPagado.primerDia.has(novedad.fecha) ||
    yaPagado.novedades.some(
      (otra) =>
        otra.motivoDeAusencia === 'suspension_igss' &&
        (ausenciaCubre(otra, novedad.fecha) || ausenciaCubre(novedad, otra.fecha) || sigueA(novedad, otra)),
    );
  return inicios(novedadesPagables(contexto), novedadesConocidas(contexto)).filter((novedad) => !tomada(novedad));
}

/** ¿La otra empieza justo al terminar la primera? Es la misma racha, y ya se tomó. */
const sigueA = (primera: NovedadDeCalculo, otra: NovedadDeCalculo): boolean =>
  ausenciaCubre({ ...primera, cantidad: String(diasQueAbarca(primera) + 1) }, otra.fecha);

/**
 * La línea «Primer día de incapacidad (a cargo del patrono)», afecta al IGSS como salario, que suma su día a la
 * bonificación. Una vez por racha; sin con qué calcularlo se avisa para ponerlo a mano, nunca queda en cero callado.
 */
export function calcularPrimerDia(contexto: ContextoDeCalculo, devengado: Devengado) {
  const resultado: LineasConDias & { avisos: AvisoDeRecibo[] } = { ...sinLineas(), avisos: [] };
  for (const novedad of porPagar(contexto)) {
    const dia = primerDiaDe({ novedad, devengado, contexto });
    if (dia === null) {
      const aviso = avisoSinLinea({ novedad, devengado, contexto });
      if (aviso) resultado.avisos.push(aviso);
      continue;
    }
    const { fecha, tramo, valor } = dia;
    const codigo = valor.monto > 0 ? CONCEPTO_DEL_PRIMER_DIA : 'primer_dia_sin_calcular';
    resultado.avisos.push({ codigo, detalle: fecha });
    if (valor.monto <= 0) continue;
    const datos = { monto: valor.monto, cantidad: aTexto(valor.parte), base: aEntero(valor.diario), fecha };
    resultado.lineas.push(
      lineaDe(contexto.conceptoDeSistema(CONCEPTO_DEL_PRIMER_DIA), { ...datos, origen: 'sistema' }),
    );
    sumarDiasAlTramo(resultado, tramo, valor.parte);
  }
  return resultado;
}

/**
 * Los primeros días que cuentan para el séptimo de la semana, como un permiso con goce: los que esta planilla paga, los de
 * los días previos y, en una complementaria, los que otra planilla de verdad pagó.
 */
export function primerosDiasDeLaSemana(inicio: string, devengado: Devengado, contexto: ContextoDeCalculo) {
  const { complementaria, periodo, novedades, yaPagado, configuracion } = contexto.entrada;
  if (!configuracion.permisoConGoceAcredita) return [];
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const todas = novedadesConocidas(contexto);
  const pagado = (novedad: NovedadDeCalculo) =>
    !complementaria ||
    novedad.fecha < periodo.desde ||
    novedades.includes(novedad) ||
    yaPagado.primerDia.has(novedad.fecha);
  return inicios(todas, todas)
    .filter((novedad) => estaEnElRango(novedad.fecha, semana) && cuentaParaLaSemana(novedad.fecha, contexto))
    .filter(pagado)
    .flatMap((novedad): { fecha: string; parte: Fraccion; monto: number }[] => {
      const dia = primerDiaDe({ novedad, devengado, contexto });
      if (dia === null || dia.valor.monto <= 0) return [];
      return [{ fecha: dia.fecha, parte: dia.valor.parte, monto: dia.valor.monto }];
    });
}
