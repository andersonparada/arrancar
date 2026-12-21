import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Cargo = EventosDominio['cultivos.depreciacion_cargada'];

/**
 * La depreciación de un mes se cargó a un ciclo (en proceso o en formación) o a la bolsa: se reclasifica del gasto de
 * depreciación de la clase del activo. El Haber lleva la localidad del cargo, la misma que lleva el gasto que cerró
 * Activos fijos, para que el centro de costo quede neto.
 */
export class ReglaDeDepreciacionCargada implements ReglaDeHecho {
  readonly nombres = ['cultivos.depreciacion_cargada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Cargo>(evento);
    const monto = datos.montoCentavos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Depreciación cargada a Cultivos'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.cargos, documentoId: datos.cargoId },
        lineas: [
          lineaDelDestino(datos, { lado: 'debe', montoCentavos: monto, evento: evento.nombre }),
          haber('gasto_de_depreciacion', monto, {
            llave: datos.claseDeActivoId,
            localidadId: datos.localidadId,
          }),
        ],
      },
    };
  }
}

/**
 * Se anuló el cargo: la partida contraria. Con la anulación por la reapertura de un mes de Activos fijos el evento trae
 * la fecha del cargo y no la de hoy (así el mes reabierto queda sin el cargo); en la anulación manual, la de hoy.
 */
export class ReglaDeCargoDeDepreciacionAnulado implements ReglaDeHecho {
  readonly nombres = ['cultivos.cargo_de_depreciacion_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Cargo>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.cargos,
      documentoId: datos.cargoId,
      motivo: 'Cargo por depreciación de Cultivos anulado',
    });
  }
}
