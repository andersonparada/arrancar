import { calcularAsuetos } from './asuetos.js';
import { avisosDelRecibo } from './avisos.js';
import { basesDe, devengadoDe } from './bases.js';
import { calcularBonificacion } from './bonificacion.js';
import { crearContexto, type ContextoDeCalculo } from './contexto.js';
import { calcularAportesPatronales, calcularCuotasOmitidas, calcularIgssLaboral, cotizaAlIgss } from './cuotas.js';
import { diasDeLosTramos, type DiasDelTramo } from './dias.js';
import { lineasDependientes } from './dependientes.js';
import type { EntradaDeCalculo, TramoDeCalculo } from './entrada.js';
import { aTexto, sumaDe, sumar, CERO, type Fraccion } from './fraccion.js';
import { lineasDeLaCondicion } from './lineas-de-condicion.js';
import { lineasDeNovedades, novedadesPagables, valuarNovedades } from './lineas-de-novedades.js';
import { aplicarDescuentos } from './neto.js';
import { lineasDePermisosConGoce } from './permisos-con-goce.js';
import { calcularProvisiones } from './provisiones.js';
import type { LineaCalculada, ReciboCalculado, ResultadoDelCalculo } from './salida.js';
import { calcularSeptimo } from './septimo.js';
import { calcularSuspensionSinIgss } from './suspension.js';
import { aplicarTopeMensual } from './tope-mensual.js';
import { sumaDeLineas } from './lineas.js';
import type { NovedadValuada } from './valuacion.js';

/** Los ingresos que el período devenga antes de las bases: condición, novedades, séptimo, asuetos y suspensión. */
interface Devengo {
  lineas: LineaCalculada[];
  /** Días pagados por tramo, con el séptimo y los asuetos: los que paga la bonificación. */
  diasPagados: Map<TramoDeCalculo, Fraccion>;
}

function devengoDelPeriodo(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): Devengo {
  const { entrada } = contexto;
  const valuadas: NovedadValuada[] = valuarNovedades(
    [...entrada.novedadesPrevias, ...novedadesPagables(contexto)],
    contexto,
  );
  const septimo = calcularSeptimo(contexto, valuadas);
  const asuetos = calcularAsuetos(contexto, valuadas);
  const diasPagados = new Map<TramoDeCalculo, Fraccion>();
  for (const tramo of dias) {
    const extra = sumar(septimo.diasPorTramo.get(tramo.tramo) ?? CERO, asuetos.diasPorTramo.get(tramo.tramo) ?? CERO);
    diasPagados.set(tramo.tramo, sumar(tramo.pagados, extra));
  }
  const lineas = [
    ...aplicarTopeMensual(lineasDeLaCondicion(dias, contexto), contexto),
    ...lineasDeNovedades(contexto),
    ...lineasDePermisosConGoce(contexto, dias),
    ...septimo.lineas,
    ...asuetos.lineas,
    ...calcularSuspensionSinIgss(contexto),
  ];
  return { lineas, diasPagados };
}

/** ¿Hubo algo que pagar? Días pagados o algún ingreso con monto: un descuento o un monto en cero no bastan (art. 88). */
function hayDevengo(dias: readonly DiasDelTramo[], devengo: Devengo): boolean {
  return (
    dias.some((tramo) => tramo.pagados.num > 0n) ||
    devengo.lineas.some((linea) => linea.tipo === 'ingreso' && linea.monto > 0)
  );
}

/** Las cuotas, los aportes y las provisiones: se calculan sobre las bases de lo ya devengado. */
function lineasDeCargas(contexto: ContextoDeCalculo, ingresos: readonly LineaCalculada[]): LineaCalculada[] {
  const bases = basesDe(ingresos);
  const cargas = [
    calcularIgssLaboral(contexto, bases.seguridadSocial),
    ...calcularAportesPatronales(contexto, bases.seguridadSocial),
    calcularCuotasOmitidas(contexto, bases.seguridadSocial),
    ...calcularProvisiones(contexto, bases),
  ];
  return cargas.filter((linea): linea is LineaCalculada => linea !== null);
}

const delTipo = (lineas: readonly LineaCalculada[], tipo: LineaCalculada['tipo']): number =>
  sumaDeLineas(lineas, (linea) => linea.tipo === tipo);

/** Los días del recibo: pagados (con el séptimo y los asuetos) y laborados, ya sumados entre los tramos. */
interface DiasDelRecibo {
  pagados: Fraccion;
  laborados: Fraccion;
}

/** Los totales del recibo a partir de sus líneas: `neto = devengado − descuentos`. */
function totalesDe(lineas: readonly LineaCalculada[]) {
  const devengado = devengadoDe(lineas);
  const descuentos = delTipo(lineas, 'descuento');
  return {
    devengado,
    descuentos,
    neto: devengado - descuentos,
    aportes: delTipo(lineas, 'aporte_patronal'),
    provisiones: delTipo(lineas, 'provision'),
  };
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
    avisos: avisosDelRecibo(contexto, { dias, lineas, diasPagados: delRecibo.pagados }),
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
    return { hayRecibo: false, aviso: { codigo: 'jornalero_sin_dias', detalle: null } };
  }
  const bonificacion = calcularBonificacion(contexto, devengo.diasPagados);
  const ingresos = [...devengo.lineas, ...(bonificacion === null ? [] : [bonificacion])];
  const conDependientes = [...ingresos, ...lineasDependientes(contexto, dias, ingresos)];
  const lineas = aplicarDescuentos([...conDependientes, ...lineasDeCargas(contexto, conDependientes)], contexto);
  return { hayRecibo: true, recibo: armarRecibo(contexto, { dias, devengo }, lineas) };
}
