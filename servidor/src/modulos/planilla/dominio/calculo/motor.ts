import { lineasDeLasComisiones } from './comisiones.js';
import { calcularAsuetos } from './asuetos.js';
import { avisosDelRecibo } from './avisos.js';
import { basesDe } from './bases.js';
import { estaEnElRango } from './calendario-de-calculo.js';
import { calcularBonificacion } from './bonificacion.js';
import { unaBonificacionPorFecha } from './bonificacion-por-fecha.js';
import { calcularComplementos } from './complementos.js';
import { crearContexto, type ContextoDeCalculo } from './contexto.js';
import { calcularAportesPatronales, calcularCuotasOmitidas, calcularIgssLaboral, cotizaAlIgss } from './cuotas.js';
import { diasDeLosTramos, type DiasDelTramo } from './dias.js';
import { lineasDependientes } from './dependientes.js';
import type { EntradaDeCalculo, TramoDeCalculo } from './entrada.js';
import { aTexto, sumaDe, sumar, CERO, type Fraccion } from './fraccion.js';
import { lineasDeLaCondicion } from './lineas-de-condicion.js';
import type { LineasConDias } from './lineas.js';
import { sumaDeLineas } from './lineas.js';
import { lineasDeNovedades, novedadesPagables, valuarNovedades } from './lineas-de-novedades.js';
import { asumirLaCuotaLaboral } from './cuota-asumida.js';
import { aplicarDescuentos } from './neto.js';
import { calcularPrimerDia } from './primer-dia.js';
import { conPeriodoDePrestacion } from './periodo-de-prestacion.js';
import { lineasDePermisosConGoce } from './permisos-con-goce.js';
import { calcularProvisiones } from './provisiones.js';
import { conRecargosComoMonto } from './recargo-como-monto.js';
import type { AvisoDeRecibo, BasesDelRecibo, LineaCalculada, ReciboCalculado, ResultadoDelCalculo } from './salida.js';
import { calcularSeptimo } from './septimo.js';
import { calcularSuspensionSinIgss } from './suspension.js';
import { aplicarTopeMensual } from './tope-mensual.js';
import { totalesDe } from './totales.js';
import type { NovedadValuada } from './valuacion.js';

/** Los ingresos que el período devenga antes de las bases: condición, novedades, séptimo, asuetos y suspensión. */
interface Devengo {
  lineas: LineaCalculada[];
  /** Días pagados por tramo, con el séptimo y los asuetos: los que paga la bonificación. */
  diasPagados: Map<TramoDeCalculo, Fraccion>;
  /** Lo que los complementos y los asuetos tienen que decirle a quien calcula. */
  avisos: AvisoDeRecibo[];
}

/** Los días pagados de cada tramo, más los que suman el séptimo y los asuetos; ninguna fecha cuenta dos veces. */
function diasConSeptimoYAsuetos(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  { septimo, asuetos, primerDia }: Record<'septimo' | 'asuetos' | 'primerDia', LineasConDias>,
) {
  const extras = [septimo, asuetos, primerDia];
  const pagados = new Map<TramoDeCalculo, Fraccion>();
  for (const { tramo, pagados: propios } of dias) {
    pagados.set(tramo, sumar(propios, sumaDe(extras.map((extra) => extra.diasPorTramo.get(tramo) ?? CERO))));
  }
  unaBonificacionPorFecha(contexto, { diasPagados: pagados, otorgados: [septimo, asuetos] });
  return pagados;
}

function devengoDelPeriodo(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): Devengo {
  const { entrada } = contexto;
  const valuadas: NovedadValuada[] = valuarNovedades(
    [...entrada.novedadesPrevias, ...entrada.yaPagado.novedades, ...novedadesPagables(contexto)],
    contexto,
  );
  const complementos = calcularComplementos(contexto);
  const devengado = { valuadas, complementos: conRecargosComoMonto(complementos.porFecha, valuadas, contexto) };
  const septimo = calcularSeptimo(contexto, devengado);
  const asuetos = calcularAsuetos(contexto, devengado);
  const primerDia = calcularPrimerDia(contexto, devengado);
  const diasPagados = diasConSeptimoYAsuetos(contexto, dias, { septimo, asuetos, primerDia });
  const lineas = [
    ...(entrada.complementaria ? [] : aplicarTopeMensual(lineasDeLaCondicion(dias, contexto), contexto)),
    ...lineasDeNovedades(contexto),
    ...lineasDePermisosConGoce(contexto, dias),
    ...complementos.lineas,
    ...septimo.lineas,
    ...asuetos.lineas,
    ...primerDia.lineas,
    ...calcularSuspensionSinIgss(contexto),
  ];
  const avisos = [...septimo.avisos, ...complementos.avisos, ...asuetos.avisos, ...primerDia.avisos];
  return { lineas, diasPagados, avisos };
}

/** ¿Hubo algo que pagar? Días pagados o algún ingreso con monto: un descuento o un monto en cero no bastan (art. 88). */
function hayDevengo(dias: readonly DiasDelTramo[], devengo: Devengo): boolean {
  return (
    dias.some((tramo) => tramo.pagados.num > 0n) ||
    devengo.lineas.some((linea) => linea.tipo === 'ingreso' && linea.monto > 0)
  );
}

/** Sin recibo, qué decirle a quien calcula: una falta anotada después de pagado el séptimo, las vacaciones o que no devengó. */
function porQueNoHayRecibo(entrada: EntradaDeCalculo, { avisos }: Devengo): AvisoDeRecibo {
  const tardia = avisos.find(({ codigo }) => codigo === 'falta_con_septimo_ya_pagado');
  if (tardia !== undefined) return tardia;
  const deVacaciones = [...(entrada.goces?.keys() ?? [])].some((fecha) => estaEnElRango(fecha, entrada.periodo));
  return { codigo: deVacaciones ? 'de_vacaciones' : 'jornalero_sin_dias', detalle: null };
}

/**
 * El derecho a vacaciones sigue corriendo durante el goce: se provisiona sobre su base más lo gozado, sin que el goce
 * entre en la base que promedia el pago (CT art. 134).
 */
const conLoGozado = (bases: BasesDelRecibo, lineas: readonly LineaCalculada[]): BasesDelRecibo => ({
  ...bases,
  vacaciones: bases.vacaciones + sumaDeLineas(lineas, ({ naturaleza }) => naturaleza === 'vacaciones_gozadas'),
});

/** Las cuotas, los aportes y las provisiones: se calculan sobre las bases de lo ya devengado. */
export function lineasDeCargas(contexto: ContextoDeCalculo, ingresos: readonly LineaCalculada[]): LineaCalculada[] {
  const bases = basesDe(ingresos);
  const cargas = [
    calcularIgssLaboral(contexto, bases.seguridadSocial),
    ...calcularAportesPatronales(contexto, bases.seguridadSocial),
    calcularCuotasOmitidas(contexto, bases.seguridadSocial),
    ...calcularProvisiones(contexto, conLoGozado(bases, ingresos)),
  ];
  return cargas.filter((linea): linea is LineaCalculada => linea !== null);
}

/**
 * Las líneas fijas (lo devengado y lo que no depende de otras líneas), más lo que depende de ellas (porcentajes, fórmulas,
 * cuotas, aportes y provisiones) y los descuentos aplicados al neto. `omitir` son los conceptos cuya línea ya está fija
 * (un ajuste manual) y no se vuelve a calcular. Sirve al cálculo y al ajuste de una línea (§24).
 */
export function lineasConDependientes(
  contexto: ContextoDeCalculo,
  datos: { dias: readonly DiasDelTramo[]; fijas: readonly LineaCalculada[]; omitir: ReadonlySet<string> },
): LineaCalculada[] {
  const { dias, fijas, omitir } = datos;
  const nuevas = (lineas: LineaCalculada[]) => lineas.filter((linea) => !omitir.has(linea.conceptoId));
  const calculadas = [...fijas, ...nuevas(lineasDependientes(contexto, dias, fijas))];
  const conDependientes = [...calculadas, ...nuevas(lineasDeLasComisiones(contexto, { dias, lineas: calculadas }))];
  const conCargas = [...conDependientes, ...nuevas(lineasDeCargas(contexto, conDependientes))];
  const conDescuentos = asumirLaCuotaLaboral(aplicarDescuentos(conCargas, contexto, dias), contexto);
  return conPeriodoDePrestacion(conDescuentos, contexto.entrada.periodo.hasta);
}

/** Los días del recibo: pagados (con el séptimo y los asuetos) y laborados, ya sumados entre los tramos. */
interface DiasDelRecibo {
  pagados: Fraccion;
  laborados: Fraccion;
}

function armarRecibo(
  contexto: ContextoDeCalculo,
  { dias, devengo }: { dias: readonly DiasDelTramo[]; devengo: Devengo },
  lineas: LineaCalculada[],
): ReciboCalculado {
  const delRecibo: DiasDelRecibo = {
    pagados: sumaDe([...devengo.diasPagados.values()]),
    laborados: sumaDe(dias.map((tramo) => tramo.laborados)),
  };
  const { trabajador } = contexto.entrada;
  return {
    ...totalesDe(lineas),
    diasPagados: aTexto(delRecibo.pagados),
    diasLaborados: aTexto(delRecibo.laborados),
    afiliadoIgss: trabajador.afiliadoIgss,
    cotizaIgss: cotizaAlIgss(contexto),
    sinDocumento: trabajador.sinDocumento,
    bases: basesDe(lineas),
    lineas,
    avisos: [...avisosDelRecibo(contexto, { dias, lineas, diasPagados: delRecibo.pagados }), ...devengo.avisos],
  };
}

/**
 * Calcula el recibo de una persona en un período (`docs/modulos/diseno-planilla.md` §3.9): días, ingresos de la condición
 * y de las novedades, séptimo, asuetos, suspensión sin IGSS, bonificación incentivo, porcentajes y fórmulas, bases, cuota
 * laboral, aportes, provisiones y descuentos. Es dominio puro: no consulta nada ni guarda nada.
 *
 * Un jornalero (jornal, destajo o mixto) que no devengó nada no recibe recibo (§21.4, CT art. 88).
 * @throws ConceptoDeSistemaFaltante si el catálogo no trae un concepto de sistema que hace falta.
 * @throws ValorDeConceptoFaltante si un concepto no tiene con qué calcularse.
 */
export function calcularRecibo(entrada: EntradaDeCalculo): ResultadoDelCalculo {
  const contexto = crearContexto(entrada);
  const dias = diasDeLosTramos(contexto);
  const devengo = devengoDelPeriodo(contexto, dias);
  if (dias.every((tramo) => tramo.esJornalero) && !hayDevengo(dias, devengo)) {
    return { hayRecibo: false, aviso: porQueNoHayRecibo(entrada, devengo) };
  }
  const bonificacion = calcularBonificacion(contexto, devengo.diasPagados);
  const ingresos = [...devengo.lineas, ...(bonificacion === null ? [] : [bonificacion])];
  const lineas = lineasConDependientes(contexto, { dias, fijas: ingresos, omitir: new Set() });
  return { hayRecibo: true, recibo: armarRecibo(contexto, { dias, devengo }, lineas) };
}
