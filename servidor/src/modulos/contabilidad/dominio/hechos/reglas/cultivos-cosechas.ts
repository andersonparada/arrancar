import '../../../../core/contratos/cultivos-cosechas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { inventario, planDePartida, tipoDe } from './inventarios-comunes.js';

type Cosecha = EventosDominio['cultivos.cosecha_registrada'];

/**
 * De dónde sale el valor con que entró la cosecha: al costo, del ciclo; a valor de referencia (formación), del ingreso por
 * producción en formación; el subproducto de un ciclo cerrado, de sus otros ingresos (sin enlace, «Otros ingresos»).
 */
function haberDeLaCosecha(datos: Cosecha, total: number, evento: EventoParaRegla): LineaPlanificada {
  const { valuacion, localidadId } = datos;
  if (valuacion === 'valor_de_referencia') return haber('ingresos_por_produccion_en_formacion', total, { localidadId });
  if (valuacion === 'otros_ingresos')
    return haber('otros_ingresos_de_subproductos', total, { localidadId, alternativa: { rol: 'otros_ingresos' } });
  return lineaDelDestino({ ...datos, aBolsa: false }, { lado: 'haber', montoCentavos: total, evento: evento.nombre });
}

/** La cosecha entra a la bodega: Debe el inventario del tipo de cada producto. Un renglón de costo cero no lleva línea. */
export class ReglaDeCosechaRegistrada implements ReglaDeHecho {
  readonly nombres = ['cultivos.cosecha_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Cosecha>(evento);
    const renglones = datos.renglones.filter((r) => r.costoCentavos > 0);
    const total = renglones.reduce((suma, r) => suma + r.costoCentavos, 0);
    if (total === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Cosecha de Cultivos'),
      origen: { modulo: ORIGENES_DE_CULTIVOS.cosechas, documentoId: datos.cosechaId },
      lineas: [
        ...renglones.map((r) => inventario(tipoDe(r.tipoDeInventario, evento), { debe: r.costoCentavos })),
        haberDeLaCosecha(datos, total, evento),
      ],
    });
  }
}

/** Se anuló la cosecha: la partida contraria, contra las mismas cuentas. */
export class ReglaDeCosechaAnulada implements ReglaDeHecho {
  readonly nombres = ['cultivos.cosecha_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Cosecha>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.cosechas,
      documentoId: datos.cosechaId,
      motivo: 'Cosecha anulada',
    });
  }
}
