import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Jornales = EventosDominio['cultivos.jornales_devengados'];

/**
 * Una labor devengó jornales: el costo del ciclo (jornales más su carga laboral) contra lo que se debe a los jornaleros y,
 * aparte, contra las prestaciones y las cuotas patronales por pagar, que no se comparten con las cuentas de Planilla
 * (dictamen del 2026-12-21). `montoCentavos` no incluye la carga. `jornalesSinIgssCentavos` no cambia la partida: es el
 * dato de la diferencia permanente para el ISR (LAT art. 22) que lee el reporte.
 */
export class ReglaDeJornalesDevengados implements ReglaDeHecho {
  readonly nombres = ['cultivos.jornales_devengados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Jornales>(evento);
    const { montoCentavos, prestacionesCentavos, cuotasPatronalesCentavos } = datos;
    const total = montoCentavos + prestacionesCentavos + cuotasPatronalesCentavos;
    if (total <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const destino = { ...datos, aBolsa: false };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Jornales devengados de una labor de Cultivos'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.labores, documentoId: datos.laborId },
        lineas: [
          lineaDelDestino(destino, { lado: 'debe', montoCentavos: total, evento: evento.nombre }),
          haber('jornales_por_pagar', montoCentavos),
          haber('prestaciones_por_pagar', prestacionesCentavos),
          haber('cuotas_patronales_por_pagar', cuotasPatronalesCentavos),
        ],
      },
    };
  }
}

/** Se anuló la labor: la partida contraria con la fecha de la anulación. */
export class ReglaDeJornalesAnulados implements ReglaDeHecho {
  readonly nombres = ['cultivos.jornales_anulados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Jornales>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.labores,
      documentoId: datos.laborId,
      motivo: 'Labor de Cultivos anulada',
    });
  }
}
