import { devengadoDe } from './bases.js';
import type { ContextoDeCalculo } from './contexto.js';
import { lineasDeOtrosDescuentos } from './descuentos-programados.js';
import { baseSalarialDe, calcularEmbargos } from './embargos.js';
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

/** Los descuentos con monto ya fijado a mano no se vuelven a calcular desde su descuento programado. */
function sinLosYaFijados(contexto: ContextoDeCalculo, lineas: readonly LineaCalculada[]): ContextoDeCalculo {
  const fijados = new Set(lineas.map((linea) => linea.descuentoProgramadoId).filter((id) => id !== null));
  const { entrada } = contexto;
  return { ...contexto, entrada: { ...entrada, descuentos: entrada.descuentos.filter(({ id }) => !fijados.has(id)) } };
}

/**
 * Aplica los descuentos al neto, que nunca queda negativo (§3.9, paso 10; §3.10): primero la cuota del IGSS y el ISR;
 * después los embargos programados con sus límites (`embargos.ts`); luego, en el orden de la prelación, los descuentos de
 * la condición y los programados que no son embargos. Lo que no cupo queda pendiente en la línea, sin forzarse.
 */
export function aplicarDescuentos(lineas: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const delRecibo = sinLosYaFijados(contexto, lineas);
  const pedidas = ordenar(
    lineas.filter((linea) => linea.tipo === 'descuento'),
    delRecibo,
  );
  const aplicadas: Aplicadas = new Map();
  const devengado = devengadoDe(lineas);
  const delEstado = pedidas.filter((linea) => pasoDe(linea) <= ULTIMO_PASO_DEL_ESTADO);
  const trasElEstado = aplicar(delEstado, devengado, aplicadas);
  const margen = { lineas, disponible: trasElEstado, retenido: devengado - trasElEstado };
  const embargos = calcularEmbargos(delRecibo, margen);
  const otros = lineasDeOtrosDescuentos(delRecibo, baseSalarialDe(margen));
  const demas = ordenar([...pedidas.filter((linea) => !delEstado.includes(linea)), ...otros], delRecibo);
  aplicar(
    demas,
    embargos.reduce((resto, linea) => resto - linea.monto, trasElEstado),
    aplicadas,
  );
  return [
    ...lineas.map((linea) => aplicadas.get(linea) ?? linea),
    ...embargos,
    ...otros.map((linea) => aplicadas.get(linea) ?? linea),
  ];
}
