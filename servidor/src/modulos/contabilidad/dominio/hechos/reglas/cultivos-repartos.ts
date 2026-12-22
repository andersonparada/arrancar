import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type { LineaDeRepartoDeEvento } from '../../../../core/contratos/cultivos.contratos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { debe, haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Reparto = EventosDominio['cultivos.reparto_registrado'];

/** Lo que recibe cada ciclo, sumado por cultivo y clase: una línea por cuenta y llave. */
function lineasDeLosCiclos(datos: Reparto, evento: string): LineaPlanificada[] {
  const porCuenta = new Map<string, LineaDeRepartoDeEvento>();
  for (const parte of datos.lineas) {
    const clave = `${parte.claseDeCiclo === 'formacion'}|${parte.cultivoId}`;
    const previa = porCuenta.get(clave);
    porCuenta.set(clave, { ...parte, montoCentavos: (previa?.montoCentavos ?? 0) + parte.montoCentavos });
  }
  return [...porCuenta.values()].map((parte) =>
    lineaDelDestino(
      { ...parte, localidadId: datos.localidadId },
      { lado: 'debe', montoCentavos: parte.montoCentavos, evento },
    ),
  );
}

/**
 * Se repartió la bolsa común de una localidad en un mes: de `costos_agricolas_por_distribuir` a «en proceso» (o «en
 * formación») de cada ciclo y, lo no absorbido (tierra sin sembrar, o el reparto de cierre), a `costos_agricolas_no_absorbidos`.
 */
export class ReglaDeRepartoRegistrado implements ReglaDeHecho {
  readonly nombres = ['cultivos.reparto_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Reparto>(evento);
    const repartido = datos.lineas.reduce((suma, parte) => suma + parte.montoCentavos, 0);
    const total = repartido + datos.noAbsorbidoCentavos;
    if (total <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const { localidadId } = datos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Reparto de la bolsa agrícola de ${datos.mes.slice(0, 7)}`),
        origen: { modulo: ORIGENES_DE_CULTIVOS.repartos, documentoId: datos.repartoId },
        lineas: [
          ...lineasDeLosCiclos(datos, evento.nombre),
          debe('costos_agricolas_no_absorbidos', datos.noAbsorbidoCentavos, {
            llave: localidadId,
            localidadId,
          }),
          haber('costos_agricolas_por_distribuir', total, { llave: localidadId, localidadId }),
        ],
      },
    };
  }
}

/** Se anuló el reparto: la partida contraria con la fecha de la anulación. */
export class ReglaDeRepartoAnulado implements ReglaDeHecho {
  readonly nombres = ['cultivos.reparto_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Reparto>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.repartos,
      documentoId: datos.repartoId,
      motivo: 'Reparto de la bolsa agrícola anulado',
    });
  }
}
