import type { MargenDelRecibo } from './base-de-embargo.js';
import { avisoDeDescuentos } from './avisos-de-descuentos-por-rotulo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { hayFijadaPosterior, type EmbargoFijado } from './embargos-fijados.js';
import { restoDeAlimentos, restoDelComun } from './limites-de-embargo.js';
import { acumular, type RetencionPrevia } from './retenido-acumulado.js';
import { esAlimentosVigentes } from './orden-de-embargos.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

/** Lo que el cálculo de los embargos sabe al terminar, para avisar de lo que cambió por lo fijado a mano. */
export interface ResumenDeLoRetenido {
  margen: MargenDelRecibo;
  fijados: readonly EmbargoFijado[];
  calculados: readonly DescuentoDeCalculo[];
  lineas: readonly LineaCalculada[];
  /** Lo que retuvo cada orden, fijada o calculada, con sus fuentes, y si hay órdenes de alimentos. */
  previas: readonly RetencionPrevia[];
  hayAlimentos: boolean;
}

/**
 * Las fijadas a mano que pasan el tope de la ley, medido como lo mide el cálculo: cada una contra las fijadas antes de su
 * clase (y, con los comunes, todos los alimentos retenidos). Lo que el sistema calcula no se bloquea al fijarlo a mano.
 */
function fijadasSobreElTope(contexto: ContextoDeEmbargos, resumen: ResumenDeLoRetenido): DescuentoDeCalculo[] {
  const { margen, fijados, previas, hayAlimentos } = resumen;
  const alimentos = previas.filter(({ descuento }) => esAlimentosVigentes(descuento));
  return fijados.flatMap(({ descuento, monto }, i) => {
    const antes = previas.slice(0, i);
    const comunesDeAntes = antes.filter((previa) => !esAlimentosVigentes(previa.descuento));
    const resto = esAlimentosVigentes(descuento)
      ? restoDeAlimentos(contexto, { orden: descuento, acumulado: acumular(antes), margen })
      : restoDelComun(contexto, {
          orden: descuento,
          acumulado: acumular([...alimentos, ...comunesDeAntes]),
          margen,
          hayAlimentos,
        });
    return monto > resto ? [descuento] : [];
  });
}

/** Lo calculado que se quedó corto en una clase donde hay lo fijado: avisa que lo fijado le quitó margen. */
function avisosDeLoCalculado(resumen: ResumenDeLoRetenido): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  for (const linea of resumen.lineas.filter((propia) => propia.pendienteNoDescontado > 0)) {
    const descuento = resumen.calculados.find(({ id }) => id === linea.descuentoProgramadoId);
    if (descuento === undefined) continue;
    const alimentos = esAlimentosVigentes(descuento);
    if (!resumen.fijados.some((fijado) => esAlimentosVigentes(fijado.descuento) === alimentos)) continue;
    if (linea.monto === 0) avisos.push(avisoDeDescuentos('embargo_excede_limite', descuento.id));
    if (hayFijadaPosterior(descuento, resumen.fijados, alimentos))
      avisos.push(avisoDeDescuentos('embargo_fijado_desplaza_prelacion', descuento.id));
  }
  return avisos;
}

/**
 * Los avisos de los embargos fijados a mano (decisión 31.1.1): la línea fijada que pasa el tope sale con
 * `embargo_excede_limite` y con `embargo_fijado_excede_limite`, que impide aprobar (retenerlo es ilegal y se corrige); lo
 * calculado que se quedó sin margen por lo fijado sale con `embargo_excede_limite`, y con `embargo_fijado_desplaza_prelacion`
 * si lo fijado es de una orden que va después. El valor fijado nunca se recorta en silencio.
 */
export function avisosDeLoFijado(contexto: ContextoDeEmbargos, resumen: ResumenDeLoRetenido): AvisoDeRecibo[] {
  if (resumen.fijados.length === 0) return [];
  const sobreElTope = fijadasSobreElTope(contexto, resumen).flatMap(({ id }) => [
    avisoDeDescuentos('embargo_excede_limite', id),
    avisoDeDescuentos('embargo_fijado_excede_limite', id),
  ]);
  return [...sobreElTope, ...avisosDeLoCalculado(resumen)];
}
