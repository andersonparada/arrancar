import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { origenDelCierre } from './activos-fijos-depreciacion.js';
import { haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { LLAVE_DE_RECUPERACION } from './recuperacion-de-costos.js';

type Cargo = EventosDominio['cultivos.depreciacion_cargada'];

/** El mes cargado, que halla el cierre de Activos fijos; nunca se deduce de `fecha`, que puede venir movida. */
function datosDelCargo(evento: EventoParaRegla): Cargo {
  const datos = datosDelEvento<Cargo>(evento);
  if (!datos.mes) throw new HechoIncompleto(evento.nombre, 'mes');
  return datos;
}

/**
 * De dónde sale lo cargado según dónde quedó la depreciación del mes en Contabilidad (dictamen del 2026-12-21; fijo; lo
 * decide el procesador con la partida real del cierre): mismo ejercicio, al gasto de la clase; ejercicio anterior (esté
 * cerrado o no), a `otros_ingresos`; recogido por la apertura o sin cierre que lo explique, a `apertura_por_regularizar`.
 */
function haberDeLaDepreciacion(datos: Cargo): Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen'> {
  const { montoCentavos: monto, localidadId, claseDeActivoId, empresaId, mes } = datos;
  return {
    lineas: [haber('gasto_de_depreciacion', monto, { llave: claseDeActivoId, localidadId })],
    segunElOrigen: {
      origen: origenDelCierre(empresaId, mes),
      altaPorDato: { evento: 'activos-fijos.depreciacion_cerrada', llave: 'periodo', valor: mes },
      ejercicioAnterior: [haber('otros_ingresos', monto, { llave: LLAVE_DE_RECUPERACION, localidadId })],
      recogidoPorLaApertura: [haber('apertura_por_regularizar', monto, { localidadId })],
    },
  };
}

/**
 * La depreciación de un mes se cargó a un ciclo (en proceso o en formación) o a la bolsa: se reclasifica del gasto de
 * depreciación de la clase del activo, o de donde haya quedado ese gasto. El Haber lleva la localidad del cargo, la misma
 * que lleva el gasto que cerró Activos fijos, para que el centro de costo quede neto.
 */
export class ReglaDeDepreciacionCargada implements ReglaDeHecho {
  readonly nombres = ['cultivos.depreciacion_cargada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelCargo(evento);
    const monto = datos.montoCentavos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const { lineas, segunElOrigen } = haberDeLaDepreciacion(datos);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Depreciación cargada a Cultivos'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.cargos, documentoId: datos.cargoId },
        lineas: [lineaDelDestino(datos, { lado: 'debe', montoCentavos: monto, evento: evento.nombre }), ...lineas],
        segunElOrigen,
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
    const datos = datosDelCargo(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.cargos,
      documentoId: datos.cargoId,
      motivo: 'Cargo por depreciación de Cultivos anulado',
    });
  }
}
