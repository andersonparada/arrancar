import '../../../../core/contratos/activos-fijos.contratos.js';
import '../../../../core/contratos/activos-fijos-mejoras.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_COSTOS_DE_ACTIVOS = 'activos-fijos.costos';
export const RECURSO_DE_MEJORAS_DE_ACTIVOS = 'activos-fijos.mejoras';
export const RECURSO_DE_PUESTAS_EN_USO = 'activos-fijos.puestas-en-uso';

/** Solo los costos de una línea de compra o manuales llevan partida; los demás orígenes los asienta otro módulo o ninguno. */
function contabilizaElCosto(origen: string): boolean {
  return origen === 'linea_de_compra' || origen === 'manual';
}

type DatosDeCapitalizacion = EventosDominio['activos-fijos.activo_capitalizado'];

/** La cuenta donde está el costo: «construcciones en curso» mientras el activo no se pone en uso; luego la de su clase. */
function lineaDelCosto(
  datos: { claseId: string; enConstruccion: boolean },
  monto: { debe: number; haber: number },
): LineaPlanificada {
  return datos.enConstruccion
    ? { rol: 'construcciones_en_curso', ...monto }
    : { rol: 'activo_fijo', llave: datos.claseId, ...monto };
}

/** Lo capitalizado (o lo anulado) contra la puente de compras de activos: con monto negativo las líneas van al revés. */
function lineasDelCosto(
  datos: { claseId: string; enConstruccion: boolean },
  montoCentavos: number,
): LineaPlanificada[] {
  const monto = Math.abs(montoCentavos);
  const [debe, haber] = montoCentavos > 0 ? [monto, 0] : [0, monto];
  return [lineaDelCosto(datos, { debe, haber }), { rol: 'puente_compras_de_activos', debe: haber, haber: debe }];
}

/**
 * Se capitalizaron costos de un activo: salen de la puente de compras de activos (donde el libro los dejó) hacia
 * «construcciones en curso» o la cuenta de la clase. Los costos manuales (DUCA, planilla de obra, aportes, donaciones) no
 * pasan por el libro: también se asientan contra la puente y el contador decide su contrapartida real. El saldo inicial lo
 * recoge la apertura y las divisiones no cambian de clase ni de cuenta: no llevan partida. Un bien de control se fue a
 * gasto y no va al balance: no lleva partida (el contador decide después la cuenta de gasto contra la puente).
 */
export class ReglaDeActivoCapitalizado implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_capitalizado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDeCapitalizacion>(evento);
    if (datos.tipoDeRegistro === 'bien_de_control') return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const propios = datos.costos.filter(({ origen }) => contabilizaElCosto(origen));
    const total = propios.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
    if (total === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Capitalización de costos de un activo fijo'),
        origen: { modulo: RECURSO_DE_COSTOS_DE_ACTIVOS, documentoId: propios[0]!.costoId },
        lineas: lineasDelCosto(datos, total),
      },
    };
  }
}

/** Se anuló un costo: su partida se deshace con otra al revés (los demás costos del mismo evento siguen). */
export class ReglaDeCostoAnulado implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.costo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.costo_anulado']>(evento);
    if (datos.montoCentavos === 0 || datos.tipoDeRegistro === 'bien_de_control' || !contabilizaElCosto(datos.origen))
      return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Costo de un activo fijo anulado'),
        origen: { modulo: RECURSO_DE_COSTOS_DE_ACTIVOS, documentoId: datos.costoId },
        lineas: lineasDelCosto(datos, -datos.montoCentavos),
      },
    };
  }
}

/**
 * Poner un activo en uso («Disponible para uso»): su costo pasa de «construcciones en curso» a la cuenta de su clase. El
 * activo que entregó otro módulo no lleva partida: la hace el módulo de origen (la plantación de Cultivos), y esta lo
 * contaría dos veces. Se filtra por el activo, no por el origen de cada costo.
 */
export class ReglaDeActivoPuestoEnUso implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_puesto_en_uso'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.activo_puesto_en_uso']>(evento);
    if (datos.moduloDeOrigen || datos.costoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.costoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Activo fijo puesto en uso'),
        origen: { modulo: RECURSO_DE_PUESTAS_EN_USO, documentoId: datos.activoId },
        lineas: [
          { rol: 'activo_fijo', llave: datos.claseId, debe: monto, haber: 0 },
          { rol: 'construcciones_en_curso', debe: 0, haber: monto },
        ],
      },
    };
  }
}

/** Deshacer «poner en uso»: se deshace la reclasificación (se cancela y, si el mes cerró, se reversa). */
export class ReglaDeActivoDevueltoAConstruccion implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_devuelto_a_construccion'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.activo_devuelto_a_construccion']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_PUESTAS_EN_USO, documentoId: datos.activoId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Activo fijo devuelto a construcción',
      },
    };
  }
}

/**
 * Una mejora o un costo posterior suma al activo contra la puente. Si es una nota de crédito (monto negativo) que dejó un
 * exceso sobre el valor en libros (V-6), ese exceso devuelve depreciación acumulada contra otros ingresos: el contable lo
 * trata como ingreso (el fiscal solo se informa para la conciliación del ISR).
 */
export class ReglaDeMejoraCapitalizada implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.mejora_capitalizada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.mejora_capitalizada']>(evento);
    if (datos.montoCentavos === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const exceso = datos.montoCentavos < 0 ? datos.excesoContableCentavos : 0;
    const lineas = [...lineasDelCosto({ ...datos, enConstruccion: false }, datos.montoCentavos)];
    if (exceso > 0)
      lineas.push(
        { rol: 'depreciacion_acumulada', llave: datos.claseId, debe: exceso, haber: 0 },
        { rol: 'otros_ingresos', debe: 0, haber: exceso },
      );
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(datos.clase === 'mejora' ? 'Mejora de un activo fijo' : 'Costo posterior de un activo fijo'),
        origen: { modulo: RECURSO_DE_MEJORAS_DE_ACTIVOS, documentoId: datos.mejoraId },
        lineas,
      },
    };
  }
}
