import '../../../../core/contratos/activos-fijos-mejoras.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { RECURSO_DE_MEJORAS_DE_ACTIVOS } from './activos-fijos-costos.js';
import { glosaDe } from './glosas.js';

type MejoraAnulada = EventosDominio['activos-fijos.mejora_anulada'];

/**
 * Devuelve el exceso: se abona la depreciación acumulada de la clase y el cargo depende de dónde quedó la partida de la
 * nota (lo decide el procesador): mismo ejercicio, `otros_ingresos`; de un ejercicio anterior, a ajustes de ejercicios
 * anteriores; recogida por la apertura, a `apertura_por_regularizar`; todavía sin contabilizar, espera.
 */
function partidaDelExceso(datos: MejoraAnulada): PartidaPlanificada {
  const monto = datos.excesoContableCentavos;
  const origen = { modulo: RECURSO_DE_MEJORAS_DE_ACTIVOS, documentoId: datos.mejoraId };
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe('Exceso de una nota de crédito anulada'),
    origen,
    accesoria: true,
    lineas: [
      { rol: 'otros_ingresos', debe: monto, haber: 0 },
      { rol: 'depreciacion_acumulada', llave: datos.claseId, debe: 0, haber: monto },
    ],
    segunElOrigen: {
      origen,
      lado: 'debe',
      ejercicioAnterior: [{ rol: 'ajustes_de_ejercicios_anteriores', debe: monto, haber: 0 }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', debe: monto, haber: 0 }],
    },
  };
}

/**
 * Se anuló una mejora o un costo posterior (CT-ORI-e). Sus costos se deshacen con `costo_anulado`; aquí solo queda el
 * exceso que una nota de crédito había reconocido como ingreso. Sin exceso no hay partida.
 */
export class ReglaDeMejoraAnulada implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.mejora_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<MejoraAnulada>(evento);
    if (datos.excesoContableCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return { tipo: 'partida', partida: partidaDelExceso(datos) };
  }
}
