import { baseConMarcas, baseDelEmbargo, pisoDelPeriodo, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import type { DatosDeLaMedicion, OrdenParaMedir } from './orden-para-medir.js';
import { pedidoDel } from './pedido-en-la-liquidacion.js';

/** Con qué se mide: el recibo, su margen y todas las órdenes de la persona que cuentan. */
export interface Medicion {
  contexto: ContextoDeEmbargos;
  margen: MargenDelRecibo;
  ordenes: readonly OrdenParaMedir[];
}

/** Lo que la orden pide en este recibo; nada si todavía no empieza. */
export function loQuePide({ contexto, margen }: Medicion, descuento: DescuentoDeCalculo): number {
  if (descuento.fechaDeInicio > contexto.entrada.periodo.hasta) return 0;
  return pedidoDel(contexto, descuento, baseDelEmbargo(descuento, margen));
}

const SI_O_NO = [false, true];

/** La base con cada combinación de lo que una orden puede alcanzar, con la llave `bonificacion,anual,indemnizacion`. */
function basesPosibles(margen: MargenDelRecibo): Record<string, number> {
  const bases: Record<string, number> = {};
  for (const incluyeBonificacion of SI_O_NO)
    for (const alcanzaAguinaldoYBono14 of SI_O_NO)
      for (const tomaIndemnizacion of SI_O_NO) {
        const marcas = { incluyeBonificacion, alcanzaAguinaldoYBono14, tomaIndemnizacion };
        bases[Object.values(marcas).map(Number).join(',')] = baseConMarcas(marcas, margen);
      }
  return bases;
}

/** La foto de con qué se midió el recibo, para medir otra vez al pagar (§43.3 e). */
export function datosDeLaMedicion(medicion: Medicion): DatosDeLaMedicion {
  const { contexto, margen, ordenes } = medicion;
  const { parametros, configuracion } = contexto.entrada;
  const { disponible, retenido, noSuperaElMinimo } = margen;
  return {
    version: 1,
    margen: { disponible, retenido, noSuperaElMinimo },
    bases: basesPosibles(margen),
    piso: configuracion.embargos.base === 'total_con_piso' ? pisoDelPeriodo(contexto) : 0,
    parametros: {
      embargoAlimentosMaxPct: parametros.embargoAlimentosMaxPct,
      embargoComunMaxPct: parametros.embargoComunMaxPct,
      embargoAdicionalConAlimentosPct: parametros.embargoAdicionalConAlimentosPct,
      embargoTotalMaxConAlimentosPct: parametros.embargoTotalMaxConAlimentosPct,
    },
    reglas: { base: configuracion.embargos.base, combinacion: configuracion.embargos.combinacion },
    fuentes: contexto.fuentes ? { ...contexto.fuentes.restante() } : null,
    ordenes: ordenes.map(({ descuento }) => ({ descuentoId: descuento.id, pidio: loQuePide(medicion, descuento) })),
  };
}
