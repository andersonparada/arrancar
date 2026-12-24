import '../../../../core/contratos/cultivos-cosechas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { MARCAS_DE_LINEA } from '../haber-del-origen.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { debe, haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

type Perdida = EventosDominio['cultivos.perdida_registrada'];

/** Las dos llaves del rol `perdidas_agricolas`: por omisión van a la misma cuenta, y `sin_acta` se puede enlazar aparte. */
export const LLAVES_DE_PERDIDA = { conActa: 'con_acta', sinActa: 'sin_acta' } as const;

/** Solo lo cargado sin acta se puede mover después. */
const marcaDe = ({ conActa }: Perdida) => (conActa ? {} : { descripcion: MARCAS_DE_LINEA.perdidaSinActa });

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
        glosa: glosaDe(`Pérdida agrícola por ${nombreEnGlosa(datos.causa)}`),
        origen: { modulo: ORIGENES_DE_CULTIVOS.perdidas, documentoId: datos.perdidaId },
        lineas: [
          debe('perdidas_agricolas', monto, { llave: soporte, localidadId, ...marcaDe(datos) }),
          lineaDelDestino({ ...datos, aBolsa: false }, { lado: 'haber', montoCentavos: monto, evento: evento.nombre }),
        ],
      },
    };
  }
}

type Reclasificada = EventosDominio['cultivos.perdida_reclasificada'];

/**
 * A la pérdida sin acta se le adjuntó después: el gasto pasa a la llave `con_acta` desde la cuenta que cargó la pérdida.
 * Solo si tiene partida y la cuenta cambia. La deducción es del año de la pérdida: si el acta llega en otro año no hay
 * partida, queda el aviso para el contador (como el soporte de un faltante, B-P4).
 */
export class ReglaDePerdidaReclasificada implements ReglaDeHecho {
  readonly nombres = ['cultivos.perdida_reclasificada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Reclasificada>(evento);
    const { montoCentavos: monto, localidadId, fecha } = datos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: fecha };
    if (datos.fechaDeLaPerdida.slice(0, 4) < fecha.slice(0, 4))
      return { tipo: 'sin_partida', fechaDelHecho: fecha, aviso: 'soporte_de_ejercicio_anterior' };
    const marca = MARCAS_DE_LINEA.perdidaSinActa;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe('Reclasificación de una pérdida agrícola que ya tiene acta'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.perdidas, documentoId: datos.perdidaId },
        lineas: [
          debe('perdidas_agricolas', monto, { llave: LLAVES_DE_PERDIDA.conActa, localidadId }),
          haber('perdidas_agricolas', monto, { llave: LLAVES_DE_PERDIDA.sinActa, localidadId, descripcion: marca }),
        ],
        accesoria: true,
        soloConPartidaVigente: true,
        haberDelOrigen: { marca },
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
