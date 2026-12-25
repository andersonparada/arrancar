import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { conSigno, cuentaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Costo = EventosDominio['cultivos.costo_de_planilla_asignado'];
type Reclasificacion = EventosDominio['cultivos.costo_de_planilla_reclasificado'];

const VARIACION = 'variacion_de_produccion_agricola';

/** La cuenta de la siembra: la variación si ya estaba cerrada; si no, la de su ciclo o la bolsa. */
function lineaDeLaSiembra(linea: Costo['lineas'][number], centavos: number, evento: string) {
  const { localidadId } = linea;
  if (linea.aVariacion) return conSigno(VARIACION, centavos, { localidadId });
  const destino = cuentaDelDestino(linea, evento);
  return conSigno(destino.rol, centavos, { llave: destino.llave, localidadId });
}

/**
 * El costo de una planilla llegó a las siembras: de «Mano de obra por asignar» (que la planilla cargó, por finca) a en
 * proceso o en formación de cada cultivo, y el trabajo común del campo a la bolsa de la finca. Lo de una siembra ya
 * cerrada va a la variación de producción (`diseno-dia-de-la-cuadrilla.md` §13).
 */
export class ReglaDeCostoDePlanillaAsignado implements ReglaDeHecho {
  readonly nombres = ['cultivos.costo_de_planilla_asignado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Costo>(evento);
    const lineas = datos.lineas.flatMap((linea) => {
      const { localidadId, montoCentavos } = linea;
      return [
        lineaDeLaSiembra(linea, montoCentavos, evento.nombre),
        conSigno('mano_de_obra_por_asignar', -montoCentavos, { llave: localidadId, localidadId }),
      ];
    });
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Mano de obra de la planilla asignada a las siembras'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.costosDePlanilla, documentoId: datos.planillaId },
        lineas,
      },
    };
  }
}

/** Se anuló la planilla: la partida contraria con la fecha de la anulación. */
export class ReglaDeCostoDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['cultivos.costo_de_planilla_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Costo>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.costosDePlanilla,
      documentoId: datos.planillaId,
      motivo: 'Planilla anulada: sale su mano de obra de las siembras',
    });
  }
}

/**
 * El costo de una planilla cambió de cuenta: de la variación a «en proceso» (la siembra se reabrió) o al revés (se anuló
 * con la siembra ya cerrada). Cada cambio es su propia partida y otro lo compensa: no se reversa.
 */
export class ReglaDeCostoDePlanillaReclasificado implements ReglaDeHecho {
  readonly nombres = ['cultivos.costo_de_planilla_reclasificado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Reclasificacion>(evento);
    const lineas = datos.lineas.flatMap((linea) => [
      lineaDeLaSiembra(linea, linea.montoCentavos, evento.nombre),
      conSigno(VARIACION, -linea.montoCentavos, { localidadId: linea.localidadId }),
    ]);
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Mano de obra de una planilla entre la siembra y la variación de producción'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.reclasificacionesDePlanilla, documentoId: datos.reclasificacionId },
        lineas,
      },
    };
  }
}
