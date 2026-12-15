import type { ContextoDeCalculo } from './contexto.js';
import { devengadoDe } from './bases.js';
import { pisoDelPeriodo } from './base-de-embargo.js';
import { sumaDeLineas } from './lineas.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const aviso = (codigo: string, detalle: string | null = null): AvisoDeRecibo => ({ codigo, detalle });

const esLineaDeEmbargo = (linea: LineaCalculada): boolean =>
  linea.descuentoProgramadoId !== null &&
  (linea.naturaleza === 'embargo_alimentos' || linea.naturaleza === 'embargo_judicial');

/** Los avisos de lo retenido a menos de lo ordenado: sin margen (nada) o con exceso del límite (algo). */
const avisosDeLoPendiente = (embargos: readonly LineaCalculada[]): AvisoDeRecibo[] =>
  embargos
    .filter((linea) => linea.pendienteNoDescontado > 0)
    .map((linea) =>
      aviso(linea.monto === 0 ? 'embargo_sin_margen' : 'embargo_excede_limite', linea.descuentoProgramadoId),
    );

/** Con la lectura literal sin salario mínimo conocido no se puede saber si el embargo común procede: se avisa. */
function avisoDeMinimoDesconocido(contexto: ContextoDeCalculo, embargos: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const { configuracion, minimoDiario } = contexto.entrada;
  const hayComunes = embargos.some((linea) => linea.naturaleza === 'embargo_judicial');
  return configuracion.embargos.base === 'literal' && minimoDiario === null && hayComunes
    ? [aviso('embargo_sin_minimo_conocido')]
    : [];
}

/**
 * Los avisos de los embargos del recibo, sin cifras, según lo que quedó en sus líneas: `embargo_sin_margen` (no se retuvo
 * nada: informe al juzgado), `embargo_excede_limite` (se retuvo menos de lo ordenado), `neto_bajo_minimo_por_embargo`,
 * `embargo_sin_minimo_conocido` y `configuracion_de_embargos_no_permitida`.
 */
export function avisosDeEmbargos(contexto: ContextoDeCalculo, lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const embargos = lineas.filter(esLineaDeEmbargo);
  if (embargos.length === 0) return [];
  const avisos = [...avisosDeLoPendiente(embargos), ...avisoDeMinimoDesconocido(contexto, embargos)];
  if (contexto.entrada.configuracion.embargos.fueraDeLoPermitido)
    avisos.push(aviso('configuracion_de_embargos_no_permitida'));
  const piso = pisoDelPeriodo(contexto);
  const neto = devengadoDe(lineas) - sumaDeLineas(lineas, (linea) => linea.tipo === 'descuento');
  if (piso > 0 && neto < piso && embargos.some((linea) => linea.monto > 0))
    avisos.push(aviso('neto_bajo_minimo_por_embargo'));
  return avisos;
}
