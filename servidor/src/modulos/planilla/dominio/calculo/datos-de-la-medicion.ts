import { claseDeAlimentos } from './alimentos-en-el-recibo.js';
import {
  baseConMarcas,
  baseDelEmbargo,
  llaveDeLaBase,
  pisoDelPeriodo,
  type MargenDelRecibo,
} from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import type { ClaseEnElRecibo, DatosDeLaMedicion, MotivoSinMedir, OrdenParaMedir } from './orden-para-medir.js';
import { pedidoDel } from './pedido-en-la-liquidacion.js';

/** Con qué se mide: el recibo, su margen y todas las órdenes de la persona que cuentan. */
export interface Medicion {
  contexto: ContextoDeEmbargos;
  margen: MargenDelRecibo;
  ordenes: readonly OrdenParaMedir[];
  /** Las que su continuación dejó sin efecto en este período: no cuentan frente a las demás. */
  reemplazadas: ReadonlySet<string>;
  /** Lo que ya se calculó que pide cada forma de una orden: se consulta en todos los supuestos. */
  pedidos: Map<DescuentoDeCalculo, number>;
  /** El lugar de cada forma en el orden de los embargos. */
  lugares: ReadonlyMap<DescuentoDeCalculo, number>;
  /** Las órdenes que corren en el recibo o tienen línea en él, pidan o no. */
  corren: ReadonlySet<string>;
  /** Lo que dicen de la presencia de alimentos las que corren y no piden nada. */
  sinPedir: ClaseEnElRecibo;
}

/** Lo que la orden pide en este recibo; nada si todavía no empieza. */
export function loQuePide({ contexto, margen, pedidos }: Medicion, descuento: DescuentoDeCalculo): number {
  let pedido = pedidos.get(descuento);
  if (pedido === undefined) {
    const empezo = descuento.fechaDeInicio <= contexto.entrada.periodo.hasta;
    pedido = empezo ? pedidoDel(contexto, descuento, baseDelEmbargo(descuento, margen)) : 0;
    pedidos.set(descuento, pedido);
  }
  return pedido;
}

const SI_O_NO = [false, true];

/** La base con cada combinación de lo que una orden puede alcanzar, con la llave `bonificacion,anual,indemnizacion`. */
function basesPosibles(margen: MargenDelRecibo): Record<string, number> {
  const bases: Record<string, number> = {};
  for (const incluyeBonificacion of SI_O_NO)
    for (const alcanzaAguinaldoYBono14 of SI_O_NO)
      for (const tomaIndemnizacion of SI_O_NO) {
        const marcas = { incluyeBonificacion, alcanzaAguinaldoYBono14, tomaIndemnizacion };
        bases[llaveDeLaBase(marcas)] = baseConMarcas(marcas, margen);
      }
  return bases;
}

/** Lo que de una orden se guarda: lo que pidió, si corrió en el recibo y de qué clase es. */
const datosDeLaOrden = (medicion: Medicion, orden: OrdenParaMedir): DatosDeLaMedicion['ordenes'][number] => ({
  descuentoId: orden.descuento.id,
  pidio: loQuePide(medicion, orden.descuento),
  corrio: medicion.corren.has(orden.descuento.id),
  alimentos: claseDeAlimentos(orden),
});

/** La foto de con qué se midió el recibo, para medir otra vez al pagar (§43.3 e). */
export function datosDeLaMedicion(medicion: Medicion, sinMedir: MotivoSinMedir | null): DatosDeLaMedicion {
  const { contexto, margen, ordenes } = medicion;
  const { parametros, configuracion } = contexto.entrada;
  const { disponible, retenido, noSuperaElMinimo } = margen;
  return {
    version: 1,
    sinMedir,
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
    ordenes: ordenes.map((orden) => datosDeLaOrden(medicion, orden)),
  };
}
