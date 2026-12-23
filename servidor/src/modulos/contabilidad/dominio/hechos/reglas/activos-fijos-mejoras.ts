import '../../../../core/contratos/activos-fijos-mejoras.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { RECURSO_DE_MEJORAS_DE_ACTIVOS } from './activos-fijos-costos.js';
import {
  contabilizaElCosto,
  exigirVersionDeCostos,
  lineasDelActivo,
  tieneMonto,
  partidasDeNotas,
} from './activos-fijos-lineas-del-activo.js';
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

type DatosDeMejora = EventosDominio['activos-fijos.mejora_capitalizada'];

/** Lo que suma la mejora contra la puente y las contrapartidas; en la versión 1, todo contra la puente. */
function lineasDeLaMejora(datos: DatosDeMejora, version: number): LineaPlanificada[] {
  const costos =
    version < 2 ? [{ montoCentavos: datos.montoCentavos }] : datos.costos.filter((c) => contabilizaElCosto(c.origen));
  const lineas = lineasDelActivo({ ...datos, enConstruccion: false }, costos);
  const exceso = datos.montoCentavos < 0 ? datos.excesoContableCentavos : 0;
  if (exceso <= 0) return lineas;
  return [
    ...lineas,
    { rol: 'depreciacion_acumulada', llave: datos.claseId, debe: exceso, haber: 0 },
    { rol: 'otros_ingresos', debe: 0, haber: exceso },
  ];
}

/**
 * Una mejora o un costo posterior suma al activo contra la puente (o contra la contrapartida de lo manual). Si es una nota
 * de crédito (monto negativo) que dejó un exceso sobre el valor en libros (V-6), ese exceso devuelve depreciación
 * acumulada contra otros ingresos: el contable lo trata como ingreso (el fiscal solo se informa para la conciliación).
 */
export class ReglaDeMejoraCapitalizada implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.mejora_capitalizada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionDeCostos(evento);
    const datos = datosDelEvento<DatosDeMejora>(evento);
    const lineas = lineasDeLaMejora(datos, evento.version);
    const notas = evento.version < 2 ? [] : partidasDeNotas(datos.costos, datos.fecha);
    const principal: PartidaPlanificada[] = tieneMonto(lineas)
      ? [
          {
            fechaDelHecho: datos.fecha,
            glosa: glosaDe(datos.clase === 'mejora' ? 'Mejora de un activo fijo' : 'Costo posterior de un activo fijo'),
            origen: { modulo: RECURSO_DE_MEJORAS_DE_ACTIVOS, documentoId: datos.mejoraId },
            lineas,
          },
        ]
      : [];
    const partidas = [...principal, ...notas];
    if (partidas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return partidas.length === 1 ? { tipo: 'partida', partida: partidas[0]! } : { tipo: 'partidas', partidas };
  }
}
