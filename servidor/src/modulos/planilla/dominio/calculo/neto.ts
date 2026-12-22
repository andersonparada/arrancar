import { disponibleDe, esDelParDeCondonacion } from './bases.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { lineasDeOtrosDescuentos } from './descuentos-programados.js';
import { baseSalarialDe, pisoDelPeriodo, type MargenDelRecibo } from './base-de-embargo.js';
import { porcentajeDe } from './dinero.js';
import { calcularEmbargos, type ResultadoDeEmbargos } from './embargos.js';
import { embargosFijadosDe, sinLosYaFijados, type EmbargoFijado } from './embargos-fijados.js';
import type { DiasDelTramo } from './dias.js';
import { noSuperaElMinimo } from './minimo.js';
import type { LineaCalculada } from './salida.js';

/**
 * Prelación de los descuentos (§3.10): 0 cuota del IGSS, 1 ISR, 2 embargo por alimentos, 3 otros embargos, 4 anticipos y
 * deudas con el patrono, 5 préstamos de terceros, cuotas sindicales y otros voluntarios. Dentro de cada paso, el orden del recibo.
 */
const PASO_POR_NATURALEZA: Readonly<Record<string, number>> = {
  igss_laboral: 0,
  isr: 1,
  embargo_alimentos: 2,
  embargo_judicial: 3,
  prestamo_de_tercero: 5,
  cuota_sindical: 5,
  otro_descuento_voluntario: 5,
};
const PASO_DE_ANTICIPOS = 4;
const ULTIMO_PASO_DEL_ESTADO = 1;

/** Cada línea pedida y cómo quedó al aplicarla (la identidad de la línea pedida es la llave). */
type Aplicadas = Map<LineaCalculada, LineaCalculada>;

const pasoDe = (linea: LineaCalculada): number => PASO_POR_NATURALEZA[linea.naturaleza] ?? PASO_DE_ANTICIPOS;

function ordenar(lineas: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const orden = (linea: LineaCalculada) => contexto.conceptoPorId.get(linea.conceptoId)?.ordenEnRecibo ?? 0;
  return [...lineas].sort((a, b) => pasoDe(a) - pasoDe(b) || orden(a) - orden(b));
}

/** Aplica cada línea contra lo que queda del devengado: lo que no cabe se guarda como pendiente y no se fuerza. */
function aplicar(pedidas: readonly LineaCalculada[], disponible: number, aplicadas: Aplicadas): number {
  for (const linea of pedidas) {
    const monto = Math.min(linea.monto, disponible);
    disponible -= monto;
    aplicadas.set(linea, { ...linea, monto, pendienteNoDescontado: linea.pendienteNoDescontado + linea.monto - monto });
  }
  return disponible;
}

/**
 * Los préstamos de terceros, los voluntarios y las deudas con el patrono (préstamos, tienda o comisariato, daños) solo se
 * descuentan donde el salario es embargable (CT arts. 96 y 99); el anticipo de salario no.
 */
function esDeCapacidadLimitada(linea: LineaCalculada, contexto: ContextoDeCalculo): boolean {
  if (linea.naturaleza === 'prestamo_de_tercero' || linea.naturaleza === 'otro_descuento_voluntario') return true;
  const descuento = contexto.entrada.descuentos.find(({ id }) => id === linea.descuentoProgramadoId);
  return descuento?.clase === 'deuda_con_el_patrono';
}

/**
 * Cuánto pueden descontar entre todos los préstamos de terceros y los voluntarios (§3.10, pasos 5 y 6): el porcentaje
 * embargable de la base salarial menos lo que ya retuvieron los embargos, nada si el salario no supera el mínimo (lectura
 * literal) y sin bajar del piso con `total_con_piso`. Los pasos 4 a 6 no bajan el neto del inembargable.
 */
export function capacidadDeVoluntarios(
  contexto: ContextoDeEmbargos,
  margen: MargenDelRecibo,
  embargado: number,
): number {
  const { configuracion, parametros } = contexto.entrada;
  if (configuracion.embargos.base === 'literal' && margen.noSuperaElMinimo) return 0;
  const embargable = porcentajeDe(baseSalarialDe(margen), parametros.embargoComunMaxPct);
  const piso = configuracion.embargos.base === 'total_con_piso' ? pisoDelPeriodo(contexto) : 0;
  return Math.max(0, Math.min(embargable - embargado, margen.disponible - embargado - piso));
}

/** Aplica los descuentos de los pasos 4 a 6: los de capacidad limitada comparten su tope; los demás, solo el neto. */
function aplicarDeLosPasos4a6(
  pedidas: readonly LineaCalculada[],
  restante: { disponible: number; capacidad: number },
  destino: { aplicadas: Aplicadas; contexto: ContextoDeCalculo },
): void {
  const { aplicadas, contexto } = destino;
  for (const linea of pedidas) {
    const limitada = esDeCapacidadLimitada(linea, contexto);
    const tope = limitada ? Math.min(restante.disponible, restante.capacidad) : restante.disponible;
    const monto = Math.min(linea.monto, tope);
    restante.disponible -= monto;
    if (limitada) restante.capacidad -= monto;
    aplicadas.set(linea, { ...linea, monto, pendienteNoDescontado: linea.pendienteNoDescontado + linea.monto - monto });
  }
}

/** Aplica el IGSS y el ISR contra el devengado y deja el margen que queda para los embargos. */
function margenTrasElEstado(
  datos: { lineas: readonly LineaCalculada[]; contexto: ContextoDeCalculo; dias: readonly DiasDelTramo[] },
  delEstado: readonly LineaCalculada[],
  aplicadas: Aplicadas,
): MargenDelRecibo {
  const { lineas, contexto, dias } = datos;
  const devengado = disponibleDe(lineas);
  const disponible = aplicar(delEstado, devengado, aplicadas);
  return {
    lineas,
    disponible,
    retenido: devengado - disponible,
    noSuperaElMinimo: noSuperaElMinimo(contexto, dias, lineas),
  };
}

/** Las líneas fijadas a mano que son embargos ya cuentan en los topes: no se vuelven a aplicar contra el neto. */
const esEmbargoFijado = (linea: LineaCalculada, fijados: readonly EmbargoFijado[]): boolean =>
  fijados.some(({ descuento }) => descuento.id === linea.descuentoProgramadoId);

/** Lo que los descuentos de después del IGSS y el ISR necesitan saber de lo ya decidido. */
interface TrasElEstado {
  pedidas: readonly LineaCalculada[];
  delEstado: readonly LineaCalculada[];
  margen: MargenDelRecibo;
  fijados: readonly EmbargoFijado[];
  embargos: ResultadoDeEmbargos;
}

/** Aplica los descuentos de los pasos 4 a 6 con lo que dejaron los embargos (lo fijado a mano incluido) y devuelve los no pedidos. */
function aplicarTrasLosEmbargos(
  datos: TrasElEstado,
  entorno: { delRecibo: ContextoDeCalculo; contexto: ContextoDeCalculo; aplicadas: Aplicadas },
): LineaCalculada[] {
  const { pedidas, delEstado, margen, fijados, embargos } = datos;
  const { delRecibo, contexto, aplicadas } = entorno;
  const embargado = embargos.fijado + embargos.lineas.reduce((suma, linea) => suma + linea.monto, 0);
  const otros = lineasDeOtrosDescuentos(delRecibo, baseSalarialDe(margen));
  const restantes = pedidas.filter((linea) => !delEstado.includes(linea) && !esEmbargoFijado(linea, fijados));
  const restante = {
    disponible: Math.max(0, margen.disponible - embargado),
    capacidad: capacidadDeVoluntarios(delRecibo, margen, embargado),
  };
  aplicarDeLosPasos4a6(ordenar([...restantes, ...otros], delRecibo), restante, { aplicadas, contexto });
  return otros;
}

/**
 * Aplica los descuentos al neto, que nunca queda negativo (§3.9, paso 10; §3.10): primero la cuota del IGSS y el ISR;
 * después los embargos programados con sus límites (`embargos.ts`), contando como ya retenido lo que alguien fijó a mano
 * en una línea de embargo (se respeta, no se recorta); luego, en el orden de la prelación, los descuentos de la condición
 * y los programados que no son embargos. El par de la condonación no entra en la prelación ni se recorta (E3). Los préstamos de terceros, los voluntarios y las deudas con el patrono solo toman lo
 * que deja la parte embargable del salario. Lo que no cupo queda pendiente en la línea, sin forzarse.
 */
export function aplicarDescuentos(
  lineas: readonly LineaCalculada[],
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
): LineaCalculada[] {
  const delRecibo = sinLosYaFijados(contexto, lineas);
  const fijados = embargosFijadosDe(contexto, lineas);
  const pedidas = ordenar(
    lineas.filter((linea) => linea.tipo === 'descuento' && !esDelParDeCondonacion(linea)),
    delRecibo,
  );
  const aplicadas: Aplicadas = new Map();
  const delEstado = pedidas.filter((linea) => pasoDe(linea) <= ULTIMO_PASO_DEL_ESTADO);
  const margen = margenTrasElEstado({ lineas, contexto, dias }, delEstado, aplicadas);
  const embargos = calcularEmbargos(delRecibo, { margen, fijados });
  const datos = { pedidas, delEstado, margen, fijados, embargos };
  const otros = aplicarTrasLosEmbargos(datos, { delRecibo, contexto, aplicadas });
  return [
    ...lineas.map((linea) => aplicadas.get(linea) ?? linea),
    ...embargos.lineas,
    ...otros.map((linea) => aplicadas.get(linea) ?? linea),
  ];
}
