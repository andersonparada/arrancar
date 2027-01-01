import type { Periodo } from '../periodos-de-planilla.js';
import { estaEnElRango } from './calendario-de-calculo.js';
import { esComision } from './comision.js';
import { condicionDeLaFecha } from './condicion-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import { estaDeGoce } from './dias-de-goce.js';
import { conAsuetoDeComision, diasDelPeriodoGanado, parteDelAsueto } from './dias-del-periodo-ganado.js';
import type { AsuetoDeCalculo } from './entrada.js';
import { aEntero, aTexto, entre, fraccion, por, type Fraccion } from './fraccion.js';
import { asuetoEnSuspension } from './incapacidad.js';
import {
  corteDe,
  cubre,
  esSemanal,
  periodoDeLaComision,
  yaSePuedePagar,
  type ComisionGanada,
  type HistoriaDeComisiones,
} from './periodo-ganado.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const aviso = (codigo: string, detalle: string | null = null): AvisoDeRecibo => ({ codigo, detalle });

/** Lo que falta pagar del asueto de una fecha (centavos). */
export interface AsuetoPorPagar {
  fecha: string;
  monto: number;
  base: number;
  dias: Fraccion;
}

export interface CuentaDelAsueto {
  pagos: AsuetoPorPagar[];
  avisos: AvisoDeRecibo[];
}

/** Sin la historia leída, lo que trae la entrada. */
function historiaDe({ entrada }: ContextoDeCalculo): HistoriaDeComisiones {
  return (
    entrada.historiaDeComisiones ?? {
      novedades: [...entrada.novedadesPrevias, ...entrada.yaPagado.novedades, ...entrada.novedades],
      asuetos: entrada.asuetos,
      condiciones: entrada.condicionesDeOtrasFechas,
      comisiones: [],
      asuetosPagados: new Map(),
    }
  );
}

/** El contexto visto sobre todo el período ganado: sus novedades, asuetos y condiciones. */
export function contextoGanado(contexto: ContextoDeCalculo): ContextoDeCalculo {
  const { entrada } = contexto;
  const { novedades, asuetos, condiciones } = historiaDe(contexto);
  const ampliada = {
    ...entrada,
    novedades,
    novedadesPrevias: [],
    yaPagado: { ...entrada.yaPagado, novedades: [] },
    asuetos,
    condicionesDeOtrasFechas: condiciones,
  };
  return { ...contexto, entrada: ampliada };
}

/** Las comisiones de este recibo con los días en que se ganaron; la de la condición, los de la planilla. */
export function comisionesPropias({ entrada }: ContextoDeCalculo, lineas: readonly LineaCalculada[]): ComisionGanada[] {
  return lineas.filter(esComision).map(({ novedadId, monto }) => {
    const novedad = entrada.novedades.find(({ id }) => id === novedadId);
    const periodo = periodoDeLaComision(novedad, entrada.periodo);
    return { periodo, monto, diasDeclarados: novedad?.diasTrabajados ?? null };
  });
}

interface Datos {
  ganado: ContextoDeCalculo;
  propias: readonly ComisionGanada[];
  pagadas: readonly ComisionGanada[];
  historia: HistoriaDeComisiones;
}

const cubren = (comisiones: readonly ComisionGanada[], fecha: string, { ganado }: Datos): ComisionGanada[] =>
  comisiones.filter(({ periodo }) => cubre(periodo, fecha, ganado.entrada.trabajador.inicioDeLaRelacion));

/** Dentro de la relación y de lo que esta planilla puede pagar. */
function alAlcance(fecha: string, { entrada }: ContextoDeCalculo): boolean {
  const { periodo, trabajador, historiaDeComisiones } = entrada;
  const { inicioDeLaRelacion, finDeLaRelacion } = trabajador;
  if (fecha < inicioDeLaRelacion || (finDeLaRelacion !== null && fecha > finDeLaRelacion)) return false;
  return yaSePuedePagar(fecha, periodo, historiaDeComisiones?.periodosAprobados);
}

/** De un goce (lo paga su promedio) o de una suspensión sin pago no se debe nada aparte. */
export function seDebe({ fecha }: AsuetoDeCalculo, ganado: ContextoDeCalculo): boolean {
  const { novedades } = ganado.entrada;
  if (!alAlcance(fecha, ganado)) return false;
  const deGoce = novedades.some(
    (n) => n.motivoDeAusencia === 'vacaciones' && diasDesde(n.fecha, fecha) < Number(n.cantidad ?? 0),
  );
  if (deGoce || estaDeGoce(ganado, fecha)) return false;
  return conAsuetoDeComision(fecha, ganado) && ['fuera', 'se_paga'].includes(asuetoEnSuspension(fecha, ganado));
}

const diasDesde = (inicio: string, fecha: string): number =>
  fecha < inicio ? Number.POSITIVE_INFINITY : (Date.parse(fecha) - Date.parse(inicio)) / 86_400_000;

/**
 * Los asuetos que esta planilla tiene que mirar: los que cubren sus comisiones (aunque ya se hayan aprobado) y los de su
 * período que cubren comisiones pagadas antes.
 */
function candidatos(datos: Datos): AsuetoDeCalculo[] {
  const { periodo } = datos.ganado.entrada;
  return datos.historia.asuetos.filter((asueto) => {
    if (!seDebe(asueto, datos.ganado)) return false;
    if (cubren(datos.propias, asueto.fecha, datos).length > 0) return true;
    return estaEnElRango(asueto.fecha, periodo) && cubren(datos.pagadas, asueto.fecha, datos).length > 0;
  });
}

interface GrupoGanado {
  periodo: Periodo;
  monto: number;
  declarados: string | null;
}

/** Las comisiones de un mismo período se suman antes de dividir. */
function porPeriodo(comisiones: readonly ComisionGanada[]): GrupoGanado[] {
  const grupos = new Map<string, GrupoGanado>();
  for (const { periodo, monto, diasDeclarados } of comisiones) {
    const llave = `${periodo.desde}/${periodo.hasta}`;
    const grupo = grupos.get(llave) ?? { periodo, monto: 0, declarados: null };
    grupo.monto += monto;
    grupo.declarados = [grupo.declarados, diasDeclarados].reduce(
      (mayor, otro) => (otro !== null && (mayor === null || Number(otro) > Number(mayor)) ? otro : mayor),
      null,
    );
    grupos.set(llave, grupo);
  }
  return [...grupos.values()];
}

/** Lo que se debe de un período por ese asueto, con lo que hay que decir de su divisor. */
function debidoDelGrupo(grupo: GrupoGanado, asueto: AsuetoDeCalculo, datos: Datos) {
  const { periodo, monto, declarados } = grupo;
  const { dias, sinDias, pocos } = diasDelPeriodoGanado(periodo, { contexto: datos.ganado, declarados });
  const avisos: AvisoDeRecibo[] = [];
  if (sinDias) avisos.push(aviso('comision_asueto_sin_dias', `${periodo.desde}/${periodo.hasta}`));
  if (pocos) avisos.push(aviso('comision_asueto_pocos_dias', aTexto(pocos)));
  const debido = dias.num === 0n ? 0 : aEntero(entre(por(fraccion(monto), parteDelAsueto(asueto)), dias));
  const { periodo: planilla, historiaDeComisiones } = datos.ganado.entrada;
  const abierto =
    debido > 0 && !esSemanal(periodo) && periodo.hasta > corteDe(planilla, historiaDeComisiones?.periodosAprobados);
  if (abierto) avisos.push(aviso('comision_asueto_mes_abierto', periodo.hasta.slice(0, 7)));
  return { debido, dias, monto, avisos };
}

function cuentaDeUnAsueto(asueto: AsuetoDeCalculo, datos: Datos): CuentaDelAsueto {
  const todas = cubren([...datos.propias, ...datos.pagadas], asueto.fecha, datos);
  const partes = porPeriodo(todas).map((grupo) => debidoDelGrupo(grupo, asueto, datos));
  const debido = partes.reduce((suma, parte) => suma + parte.debido, 0);
  const pagado = datos.historia.asuetosPagados.get(asueto.fecha) ?? 0;
  const avisos = partes.flatMap((parte) => parte.avisos);
  if (pagado > debido) avisos.push(aviso('comision_asueto_de_mas', asueto.fecha));
  const monto = debido - pagado;
  if (monto <= 0) return { pagos: [], avisos };
  const base = partes.reduce((suma, parte) => suma + parte.monto, 0);
  if (condicionDeLaFecha(asueto.fecha, datos.ganado)?.tipoDePago !== 'comision') {
    avisos.push(aviso('comision_asueto_a_mano'));
  }
  return { pagos: [{ fecha: asueto.fecha, monto, base, dias: partes[0]!.dias }], avisos };
}

const sinRepetir = (avisos: AvisoDeRecibo[]): AvisoDeRecibo[] => [
  ...new Map(avisos.map((a) => [`${a.codigo}|${a.detalle}`, a])).values(),
];

/**
 * El asueto de la comisión (PL-COM-d): por cada asueto, la comisión del período en que se ganó entre los días
 * trabajados de ese período, menos lo que ya se pagó por esa fecha. La misma cuenta usan la planilla y el finiquito.
 */
export function cuentaDelAsuetoDeComision(
  contexto: ContextoDeCalculo,
  propias: readonly ComisionGanada[],
): CuentaDelAsueto {
  const historia = historiaDe(contexto);
  const datos = {
    ganado: contextoGanado(contexto),
    propias,
    pagadas: historia.comisiones.filter(({ sinAsueto }) => !sinAsueto),
    historia,
  };
  const cuentas = candidatos(datos).map((asueto) => cuentaDeUnAsueto(asueto, datos));
  return {
    pagos: cuentas.flatMap(({ pagos }) => pagos),
    avisos: sinRepetir(cuentas.flatMap(({ avisos }) => avisos)),
  };
}
