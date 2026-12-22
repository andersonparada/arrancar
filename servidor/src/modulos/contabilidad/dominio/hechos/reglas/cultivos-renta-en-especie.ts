import '../../../../core/contratos/cultivos-cierres.contratos.js';
import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { RentaSinArrendador } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { conSigno, haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Renta = EventosDominio['cultivos.renta_en_especie_devengada'];
type Ajuste = EventosDominio['cultivos.renta_ajustada_al_cerrar'];

/** El tercero de la renta por pagar. Las anulaciones no lo necesitan: reversan la partida original. */
function arrendadorDe(datos: { arrendadorTerceroId: string | null }, evento: string): string {
  if (!datos.arrendadorTerceroId) throw new RentaSinArrendador(evento);
  return datos.arrendadorTerceroId;
}

/**
 * Se devengó la renta en especie de un mes: el costo del ciclo (o de la bolsa) contra `renta_en_especie_por_pagar`, con el
 * arrendador como tercero de la línea. Ventas y cobros cancela el pasivo cuando se entrega el producto facturado.
 */
export class ReglaDeRentaEnEspecieDevengada implements ReglaDeHecho {
  readonly nombres = ['cultivos.renta_en_especie_devengada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Renta>(evento);
    const monto = datos.montoCentavos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Renta en especie de ${datos.mes.slice(0, 7)}`),
        origen: { modulo: ORIGENES_DE_CULTIVOS.asignaciones, documentoId: datos.asignacionId },
        lineas: [
          lineaDelDestino(datos, { lado: 'debe', montoCentavos: monto, evento: evento.nombre }),
          haber('renta_en_especie_por_pagar', monto, { terceroId: arrendadorDe(datos, evento.nombre) }),
        ],
      },
    };
  }
}

/** Se anuló la renta devengada: la partida contraria con la fecha de la anulación. */
export class ReglaDeRentaEnEspecieAnulada implements ReglaDeHecho {
  readonly nombres = ['cultivos.renta_en_especie_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Renta>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.asignaciones,
      documentoId: datos.asignacionId,
      motivo: 'Renta en especie anulada',
    });
  }
}

/**
 * El ajuste de la renta en porcentaje al cerrar el ciclo, con signo: lo que falta se devenga (en proceso contra la renta
 * por pagar) y lo devengado de más se revierte (al revés).
 */
export class ReglaDeRentaAjustadaAlCerrar implements ReglaDeHecho {
  readonly nombres = ['cultivos.renta_ajustada_al_cerrar'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Ajuste>(evento);
    const monto = datos.montoCentavos;
    if (monto === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const destino = lineaDelDestino(
      { ...datos, aBolsa: false },
      { lado: monto > 0 ? 'debe' : 'haber', montoCentavos: Math.abs(monto), evento: evento.nombre },
    );
    const terceroId = arrendadorDe(datos, evento.nombre);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Ajuste de la renta en especie al cerrar el ciclo'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.ajustesDeRenta, documentoId: datos.ajusteId },
        lineas: [destino, conSigno('renta_en_especie_por_pagar', -monto, { terceroId })],
      },
    };
  }
}

/** Se reabrió el ciclo: la partida contraria del ajuste de la renta, con la fecha del cierre que se revierte. */
export class ReglaDeAjusteDeRentaAnulado implements ReglaDeHecho {
  readonly nombres = ['cultivos.ajuste_de_renta_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Ajuste>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.ajustesDeRenta,
      documentoId: datos.ajusteId,
      motivo: 'Ajuste de la renta en especie revertido al reabrir el ciclo',
    });
  }
}
