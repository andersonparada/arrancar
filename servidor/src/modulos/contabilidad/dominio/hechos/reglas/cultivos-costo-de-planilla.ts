import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { conSigno, cuentaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Costo = EventosDominio['cultivos.costo_de_planilla_asignado'];

/**
 * El costo de una planilla llegó a las siembras: de «Mano de obra por asignar» (que la planilla cargó, por finca) a en
 * proceso o en formación de cada cultivo, y el trabajo común del campo a la bolsa de la finca
 * (`diseno-dia-de-la-cuadrilla.md` §13).
 */
export class ReglaDeCostoDePlanillaAsignado implements ReglaDeHecho {
  readonly nombres = ['cultivos.costo_de_planilla_asignado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Costo>(evento);
    const lineas = datos.lineas.flatMap((linea) => {
      const { localidadId, montoCentavos } = linea;
      const destino = cuentaDelDestino(linea, evento.nombre);
      return [
        conSigno(destino.rol, montoCentavos, { llave: destino.llave, localidadId }),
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
