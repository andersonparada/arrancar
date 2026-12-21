import { baseDelEmbargo, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { acumuladoDeLoFijado, hayFijadaMasReciente, type EmbargoFijado } from './embargos-fijados.js';
import { capacidadDelComun, topeDeAlimentos } from './limites-de-embargo.js';
import { esAlimentosVigentes } from './orden-de-embargos.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const aviso = (codigo: string, detalle: string | null): AvisoDeRecibo => ({ codigo, detalle });

/** Lo que el cálculo de los embargos sabe al terminar, para avisar de lo que cambió por lo fijado a mano. */
export interface ResumenDeLoRetenido {
  margen: MargenDelRecibo;
  fijados: readonly EmbargoFijado[];
  calculados: readonly DescuentoDeCalculo[];
  lineas: readonly LineaCalculada[];
  /** Lo retenido por alimentos, fijado y calculado, y si hay órdenes de alimentos. */
  alimentos: { retenido: number; hay: boolean };
}

/** Las fijadas a mano cuyo acumulado de su clase pasa el tope de la ley. */
function fijadasSobreElTope(contexto: ContextoDeEmbargos, resumen: ResumenDeLoRetenido): DescuentoDeCalculo[] {
  const { margen, fijados, alimentos } = resumen;
  const sobreAlimentos = acumuladoDeLoFijado(fijados, true).filter(
    ({ descuento, acumulado }) => acumulado > topeDeAlimentos(contexto, baseDelEmbargo(descuento, margen)),
  );
  const sobreComunes = acumuladoDeLoFijado(fijados, false).filter(({ descuento, acumulado }) => {
    const base = baseDelEmbargo(descuento, margen);
    return (
      acumulado >
      capacidadDelComun(contexto, { base, hayAlimentos: alimentos.hay, alimentos: alimentos.retenido, margen })
    );
  });
  return [...sobreAlimentos, ...sobreComunes].map(({ descuento }) => descuento);
}

/** Lo calculado que se quedó corto en una clase donde hay lo fijado: avisa que lo fijado le quitó margen. */
function avisosDeLoCalculado(resumen: ResumenDeLoRetenido): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  for (const linea of resumen.lineas.filter((propia) => propia.pendienteNoDescontado > 0)) {
    const descuento = resumen.calculados.find(({ id }) => id === linea.descuentoProgramadoId);
    if (descuento === undefined) continue;
    const alimentos = esAlimentosVigentes(descuento);
    if (!resumen.fijados.some((fijado) => esAlimentosVigentes(fijado.descuento) === alimentos)) continue;
    if (linea.monto === 0) avisos.push(aviso('embargo_excede_limite', descuento.id));
    if (hayFijadaMasReciente(descuento, resumen.fijados, alimentos))
      avisos.push(aviso('embargo_fijado_desplaza_prelacion', descuento.id));
  }
  return avisos;
}

/**
 * Los avisos de los embargos fijados a mano (decisión 31.1.1): la línea fijada que pasa el tope sale con
 * `embargo_excede_limite` y con `embargo_fijado_excede_limite`, que impide aprobar (retenerlo es ilegal y se corrige); lo
 * calculado que se quedó sin margen por lo fijado sale con `embargo_excede_limite`, y con `embargo_fijado_desplaza_prelacion`
 * si lo fijado es de una orden más reciente. El valor fijado nunca se recorta en silencio.
 */
export function avisosDeLoFijado(contexto: ContextoDeEmbargos, resumen: ResumenDeLoRetenido): AvisoDeRecibo[] {
  if (resumen.fijados.length === 0) return [];
  const sobreElTope = fijadasSobreElTope(contexto, resumen).flatMap(({ id }) => [
    aviso('embargo_excede_limite', id),
    aviso('embargo_fijado_excede_limite', id),
  ]);
  return [...sobreElTope, ...avisosDeLoCalculado(resumen)];
}
