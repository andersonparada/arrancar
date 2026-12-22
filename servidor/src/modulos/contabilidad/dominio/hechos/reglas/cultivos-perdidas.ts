import '../../../../core/contratos/cultivos-cosechas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { debe, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Perdida = EventosDominio['cultivos.perdida_registrada'];

/** Las dos llaves del rol `perdidas_agricolas`: por omisión van a la misma cuenta, y `sin_acta` se puede enlazar aparte. */
export const LLAVES_DE_PERDIDA = { conActa: 'con_acta', sinActa: 'sin_acta' } as const;

/**
 * Una pérdida de la cosecha en pie sale del ciclo a gasto (`perdidas_agricolas`), siempre a gasto (no se capitaliza). La
 * llave dice si tiene acta, para que la empresa pueda enlazar la pérdida sin acta a una cuenta no deducible. Contabilidad
 * nunca genera sola un débito de IVA por la pérdida: queda como aviso del módulo.
 */
export class ReglaDePerdidaRegistrada implements ReglaDeHecho {
  readonly nombres = ['cultivos.perdida_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Perdida>(evento);
    const monto = datos.montoCentavos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const soporte = datos.conActa ? LLAVES_DE_PERDIDA.conActa : LLAVES_DE_PERDIDA.sinActa;
    const { localidadId } = datos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Pérdida agrícola por ${datos.causa.replaceAll('_', ' ')}`),
        origen: { modulo: ORIGENES_DE_CULTIVOS.perdidas, documentoId: datos.perdidaId },
        lineas: [
          debe('perdidas_agricolas', monto, { llave: soporte, localidadId }),
          lineaDelDestino({ ...datos, aBolsa: false }, { lado: 'haber', montoCentavos: monto, evento: evento.nombre }),
        ],
      },
    };
  }
}

/** Se anuló la pérdida: la partida contraria con la fecha de la anulación. */
export class ReglaDePerdidaAnulada implements ReglaDeHecho {
  readonly nombres = ['cultivos.perdida_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Perdida>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.perdidas,
      documentoId: datos.perdidaId,
      motivo: 'Pérdida agrícola anulada',
    });
  }
}
