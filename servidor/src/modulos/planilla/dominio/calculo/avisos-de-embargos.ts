import { avisosDeEmbargosEnDisputa } from './avisos-de-embargos-en-disputa.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { calcularEmbargos } from './embargos.js';
import { embargosFijadosDe, margenDeLasLineas, sinLosYaFijados } from './embargos-fijados.js';
import { devengadoEnDineroDe, reintegradoDe } from './bases.js';
import { pisoDelPeriodo } from './base-de-embargo.js';
import { sumaDeLineas } from './lineas.js';
import { avisoDeDescuentos } from './avisos-de-descuentos-por-rotulo.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const esLineaDeEmbargo = (linea: LineaCalculada): boolean =>
  linea.descuentoProgramadoId !== null &&
  (linea.naturaleza === 'embargo_alimentos' || linea.naturaleza === 'embargo_judicial');

/** Los avisos de lo retenido a menos de lo ordenado: sin margen (nada) o con exceso del límite (algo). */
export const avisosDeLoPendiente = (embargos: readonly LineaCalculada[]): AvisoDeRecibo[] =>
  embargos
    .filter((linea) => linea.origen !== 'ajuste_manual' && linea.pendienteNoDescontado > 0)
    .map((linea) =>
      avisoDeDescuentos(
        linea.monto === 0 ? 'embargo_sin_margen' : 'embargo_excede_limite',
        linea.descuentoProgramadoId,
      ),
    );

/** Con la lectura literal sin salario mínimo conocido no se puede saber si el embargo común procede: se avisa. */
function avisoDeMinimoDesconocido(contexto: ContextoDeCalculo, embargos: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const { configuracion, minimoDiario } = contexto.entrada;
  const hayComunes = embargos.some((linea) => linea.naturaleza === 'embargo_judicial');
  return configuracion.embargos.base === 'literal' && minimoDiario === null && hayComunes
    ? [avisoDeDescuentos('embargo_sin_minimo_conocido')]
    : [];
}

/** Los avisos de lo fijado a mano: se vuelve a calcular el embargo con las líneas fijadas contadas en los topes. */
function avisosDeLoFijado(contexto: ContextoDeCalculo, datos: DatosDeAvisos): AvisoDeRecibo[] {
  const fijas = datos.lineas.filter((linea) => linea.origen === 'ajuste_manual');
  const fijados = embargosFijadosDe(contexto, fijas);
  if (fijados.length === 0) return [];
  const margen = margenDeLasLineas(contexto, datos);
  return calcularEmbargos(sinLosYaFijados(contexto, fijas), { margen, fijados }).avisos;
}

/** Las líneas ya calculadas del recibo y los días de sus tramos. */
export interface DatosDeAvisos {
  dias: readonly DiasDelTramo[];
  lineas: readonly LineaCalculada[];
}

/**
 * Los avisos de los embargos del recibo, sin cifras, según lo que quedó en sus líneas: `embargo_sin_margen` (no se retuvo
 * nada: informe al juzgado), `embargo_excede_limite` (se retuvo menos de lo ordenado), `neto_bajo_minimo_por_embargo`,
 * `embargo_sin_minimo_conocido`, `configuracion_de_embargos_no_permitida` y los de lo fijado a mano (`embargo_fijado_excede_limite`,
 * que impide aprobar, y `embargo_fijado_desplaza_prelacion`) y los de lo que decide un juzgado (`avisos-de-embargos-en-disputa.ts`).
 */
export function avisosDeEmbargos(contexto: ContextoDeCalculo, datos: DatosDeAvisos): AvisoDeRecibo[] {
  const { lineas } = datos;
  const embargos = lineas.filter(esLineaDeEmbargo);
  if (embargos.length === 0) return [];
  const avisos = [
    ...avisosDeLoPendiente(embargos),
    ...avisoDeMinimoDesconocido(contexto, embargos),
    ...avisosDeLoFijado(contexto, datos),
    ...avisosDeEmbargosEnDisputa(contexto.entrada.descuentos, embargos),
  ];
  if (contexto.entrada.configuracion.embargos.fueraDeLoPermitido)
    avisos.push(avisoDeDescuentos('configuracion_de_embargos_no_permitida'));
  const piso = pisoDelPeriodo(contexto);
  // Sin el reintegro: es dinero que ya era suyo y escondería que el embargo lo deja bajo el mínimo.
  const neto =
    devengadoEnDineroDe(lineas) - reintegradoDe(lineas) - sumaDeLineas(lineas, (linea) => linea.tipo === 'descuento');
  if (piso > 0 && neto < piso && embargos.some((linea) => linea.monto > 0))
    avisos.push(avisoDeDescuentos('neto_bajo_minimo_por_embargo'));
  return avisos;
}
