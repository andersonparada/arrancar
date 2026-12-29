import '../../../../core/contratos/produccion-costos.contratos.js';
import type {
  DatosDeCostosActualizados,
  RenglonDeCostoDeProduccion,
} from '../../../../core/contratos/produccion-costos.contratos.js';
import type { RepartoDeAjusteDeCosto } from '../../../../core/contratos/inventarios-produccion.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { cargo, tipoDe } from './inventarios-comunes.js';
import { cuentaDelDestino } from './inventarios-destinos.js';
import { planDeCambioDeCosto } from './inventarios-en-espera.js';

type Recalculados = EventosDominio['produccion.insumos_recalculados'];
type Anulada = EventosDominio['produccion.actualizacion_anulada'];

const VARIACION = { rol: 'variacion_de_produccion' as const };
const ORIGEN_DE_LOTES = 'produccion.ordenes';
/** Cada puesta al día es origen de su partida: con él se reversa al deshacerla. */
const ORIGEN_DE_ACTUALIZACIONES = 'produccion.costos';

/** Solo el costo propio: lo de un flete o una rebaja Inventarios ya lo llevó a la variación. */
function lineasDelRecalculo(renglon: RenglonDeCostoDeProduccion, evento: EventoParaRegla): LineaPlanificada[] {
  if (renglon.contrapartida === 'variacion') return [];
  const tipo = tipoDe(renglon.tipoDeInventario, evento);
  return [
    cargo(VARIACION, renglon.diferenciaCentavos),
    cargo({ rol: 'inventario', llave: tipo }, -renglon.diferenciaCentavos),
  ];
}

/** Cambió el costo de lo consumido por un lote: a su variación contra el inventario. Corrige el lote, no es su alta. */
export class ReglaDeInsumosDeLoteRecalculados implements ReglaDeHecho {
  readonly nombres = ['produccion.insumos_recalculados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { ordenId, fecha, renglones } = datosDelEvento<Recalculados>(evento);
    const lineas = renglones.flatMap((renglon) => lineasDelRecalculo(renglon, evento));
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe('Cambio del costo de lo usado en un lote'),
        origen: { modulo: ORIGEN_DE_LOTES, documentoId: ordenId },
        accesoria: true,
        lineas,
      },
    };
  }
}

interface Hecho {
  datos: DatosDeCostosActualizados;
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

/** Lo que sigue en bodega a su inventario, cada salida a su cuenta y lo que no tiene salida al costo de ventas. */
function lineasDeLaEntrada(entrada: RepartoDeAjusteDeCosto, { datos, evento, contexto }: Hecho) {
  const tipo = tipoDe(entrada.tipoDeInventario, evento);
  const opciones = {
    evento,
    ajuste: datos.ajusteDeLoSalido ?? contexto.ajusteDeLoSalido,
    moduloQueAjusta: 'produccion',
  };
  return [
    cargo({ rol: 'inventario', llave: tipo }, entrada.absorbidoCentavos),
    ...entrada.porSalida.map((salida) => cargo(cuentaDelDestino(salida, opciones), salida.montoCentavos)),
    cargo({ rol: 'costo_de_ventas', llave: tipoDe(entrada.tipoDeLaEntrada, evento) }, entrada.sinSalidaCentavos),
  ];
}

const sumaDe = <T>(elementos: readonly T[], monto: (elemento: T) => number) =>
  elementos.reduce((total, elemento) => total + monto(elemento), 0);

/** @throws HechoIncompleto si el desglose no suma la diferencia. */
function exigirDesglose({ datos, evento }: Hecho): void {
  const repartido = sumaDe(datos.entradas, (e) => {
    const salidas = sumaDe(e.porSalida, (s) => s.montoCentavos);
    return e.absorbidoCentavos + e.sinSalidaCentavos + salidas;
  });
  if (repartido !== datos.diferenciaCentavos) throw new HechoIncompleto(evento.nombre, 'entradas');
}

const lineasDeLaPuestaAlDia = (hecho: Hecho): LineaPlanificada[] =>
  [
    ...hecho.datos.entradas.flatMap((entrada) => lineasDeLaEntrada(entrada, hecho)),
    cargo(VARIACION, -hecho.datos.diferenciaCentavos),
  ].filter(({ debe, haber }) => debe || haber);

/** Poner al día: a la cuenta de cada salida y al inventario de lo que queda, contra la variación (§10.2). */
export class ReglaDeCostosDeLoteActualizados implements ReglaDeHecho {
  readonly nombres = ['produccion.costos_actualizados'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<DatosDeCostosActualizados>(evento);
    const hecho = { datos, evento, contexto };
    exigirDesglose(hecho);
    const partida = {
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Costos al día del lote de producción ${datos.numero}`),
      origen: { modulo: ORIGEN_DE_ACTUALIZACIONES, documentoId: datos.actualizacionId },
      lineas: lineasDeLaPuestaAlDia(hecho),
    };
    return planDeCambioDeCosto([partida], {
      obrasEnUso: datos.obrasEnUso ?? [],
      fecha: datos.fecha,
      importes: {
        inventario: sumaDe(datos.entradas, (e) => e.absorbidoCentavos),
        salidas: datos.entradas.flatMap((e) =>
          e.porSalida.map(({ activoFijoId, montoCentavos }) => ({ activoFijoId, monto: montoCentavos })),
        ),
        sinSalida: sumaDe(datos.entradas, (e) => e.sinSalidaCentavos),
      },
    });
  }
}

/** Se deshizo una puesta al día: la partida contraria. */
export class ReglaDeActualizacionAnulada implements ReglaDeHecho {
  readonly nombres = ['produccion.actualizacion_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { fecha, actualizacionId } = datosDelEvento<Anulada>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: fecha,
        origen: { modulo: ORIGEN_DE_ACTUALIZACIONES, documentoId: actualizacionId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Puesta al día de costos deshecha',
      },
    };
  }
}

export const reglasDeCostosDeProduccion = (): ReglaDeHecho[] => [
  new ReglaDeInsumosDeLoteRecalculados(),
  new ReglaDeCostosDeLoteActualizados(),
  new ReglaDeActualizacionAnulada(),
];
