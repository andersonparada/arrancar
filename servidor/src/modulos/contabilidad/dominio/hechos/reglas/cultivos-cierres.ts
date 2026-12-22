import '../../../../core/contratos/cultivos-cierres.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import {
  debe,
  haber,
  lineaDelDestino,
  ORIGENES_DE_CULTIVOS,
  reversaDeCultivos,
  rolEnProceso,
} from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Cierre = EventosDominio['cultivos.ciclo_cerrado'];
type Plantacion = EventosDominio['cultivos.plantacion_en_produccion'];

/**
 * El cierre de un ciclo manda su diferencia a las entradas, a lo ya salido de cada una y al deterioro. Falta que
 * Inventarios reparta el ajuste por salida (CT-INV-b), y no se asienta a medias: el hecho espera completo, visible en la
 * bandeja. Sin diferencia ni deterioro no hay nada que asentar.
 */
export class ReglaDeCicloCerrado implements ReglaDeHecho {
  readonly nombres = ['cultivos.ciclo_cerrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Cierre>(evento);
    const { diferenciaCentavos, deterioroCentavos, cierreId, fecha, localidadId } = datos;
    if (diferenciaCentavos === 0 && deterioroCentavos === 0) return { tipo: 'sin_partida', fechaDelHecho: fecha };
    return {
      tipo: 'en_espera',
      codigo: 'cierre_pendiente_de_inventarios',
      detalle: 'El cierre del ciclo se contabiliza cuando Inventarios reparta su ajuste por salida.',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe('Cierre de un ciclo de Cultivos'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.cierres, documentoId: cierreId },
        lineas: [
          debe('deterioro_de_produccion_agricola', deterioroCentavos, { localidadId }),
          lineaDelDestino(
            { ...datos, aBolsa: false },
            { lado: 'haber', montoCentavos: deterioroCentavos, evento: evento.nombre },
          ),
        ],
      },
    };
  }
}

/** Se reabrió el ciclo: la partida contraria de lo que el cierre haya asentado, con la fecha del cierre. */
export class ReglaDeCicloReabierto implements ReglaDeHecho {
  readonly nombres = ['cultivos.ciclo_reabierto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Cierre>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.cierres,
      documentoId: datos.cierreId,
      motivo: 'Ciclo reabierto',
    });
  }
}

/** La formación terminó: su costo pasa de «plantaciones en formación» al activo fijo de la clase de la plantación. */
export class ReglaDePlantacionEnProduccion implements ReglaDeHecho {
  readonly nombres = ['cultivos.plantacion_en_produccion'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Plantacion>(evento);
    const monto = datos.montoCentavos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const { localidadId, cultivoId, claseDeCiclo } = datos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Plantación en producción'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.plantaciones, documentoId: datos.plantacionId },
        lineas: [
          debe('activo_fijo', monto, { llave: datos.claseDeActivoId, localidadId }),
          haber(rolEnProceso(claseDeCiclo), monto, { llave: cultivoId, localidadId }),
        ],
      },
    };
  }
}

/** Se deshizo el inicio de la producción: la partida contraria con la fecha de la anulación. */
export class ReglaDeInicioDeProduccionAnulado implements ReglaDeHecho {
  readonly nombres = ['cultivos.inicio_de_produccion_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Plantacion>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.plantaciones,
      documentoId: datos.plantacionId,
      motivo: 'Inicio de la producción anulado',
    });
  }
}
