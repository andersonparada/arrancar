import '../../../../core/contratos/produccion-correcciones.contratos.js';
import type {
  DatosDePesoCorregido,
  RepartoDeCorreccion,
} from '../../../../core/contratos/produccion-correcciones.contratos.js';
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

type Anulada = EventosDominio['produccion.correccion_de_peso_anulada'];

/** Cada corrección es origen de su partida: con él se reversa al anular el lote. */
const ORIGEN_DE_CORRECCIONES = 'produccion.correcciones-de-peso';

interface Hecho {
  datos: DatosDePesoCorregido;
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

/** Lo que queda en bodega (más las libras que entraron o salieron), cada salida a su cuenta y lo demás a ventas. */
function lineasDeLaEntrada(entrada: RepartoDeCorreccion, { datos, evento, contexto }: Hecho): LineaPlanificada[] {
  const tipo = tipoDe(entrada.tipoDeInventario, evento);
  const opciones = {
    evento,
    ajuste: datos.ajusteDeLoSalido ?? contexto.ajusteDeLoSalido,
    moduloQueAjusta: 'produccion',
  };
  return [
    cargo({ rol: 'inventario', llave: tipo }, entrada.absorbidoCentavos + entrada.costoDeLaCantidadCentavos),
    ...entrada.porSalida.map((salida) => cargo(cuentaDelDestino(salida, opciones), salida.montoCentavos)),
    cargo({ rol: 'costo_de_ventas', llave: tipoDe(entrada.tipoDeLaEntrada, evento) }, entrada.sinSalidaCentavos),
  ];
}

const sumaDe = <T>(elementos: readonly T[], monto: (elemento: T) => number) =>
  elementos.reduce((total, elemento) => total + monto(elemento), 0);

/** @throws HechoIncompleto si no suma cero: el costo del lote no cambia. */
function lineasDeLaCorreccion(hecho: Hecho): LineaPlanificada[] {
  const lineas = hecho.datos.entradas
    .flatMap((entrada) => lineasDeLaEntrada(entrada, hecho))
    .filter(({ debe, haber }) => debe || haber);
  if (sumaDe(lineas, (l) => l.debe - l.haber) !== 0) throw new HechoIncompleto(hecho.evento.nombre, 'entradas');
  return lineas;
}

const importesDe = ({ entradas }: DatosDePesoCorregido) => ({
  inventario: sumaDe(entradas, (e) => e.absorbidoCentavos + e.costoDeLaCantidadCentavos),
  salidas: entradas.flatMap((e) =>
    e.porSalida.map(({ activoFijoId, montoCentavos }) => ({ activoFijoId, monto: montoCentavos })),
  ),
  sinSalida: sumaDe(entradas, (e) => e.sinSalidaCentavos),
});

/** Con el mes abierto suele quedar en cero (lo vendido se recalcula en su partida); cerrado, se asienta hoy. */
export class ReglaDePesoCorregido implements ReglaDeHecho {
  readonly nombres = ['produccion.correccion_de_peso_aprobada'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<DatosDePesoCorregido>(evento);
    const lineas = lineasDeLaCorreccion({ datos, evento, contexto });
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const partida = {
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Corrección de peso del lote de producción ${datos.numero}`),
      origen: { modulo: ORIGEN_DE_CORRECCIONES, documentoId: datos.correccionId },
      lineas,
    };
    return planDeCambioDeCosto([partida], {
      obrasEnUso: datos.obrasEnUso ?? [],
      fecha: datos.fecha,
      importes: importesDe(datos),
    });
  }
}

/** Se anuló el lote: la partida contraria de la corrección. */
export class ReglaDeCorreccionDePesoAnulada implements ReglaDeHecho {
  readonly nombres = ['produccion.correccion_de_peso_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { fecha, correccionId } = datosDelEvento<Anulada>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: fecha,
        origen: { modulo: ORIGEN_DE_CORRECCIONES, documentoId: correccionId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Corrección de peso deshecha',
      },
    };
  }
}

export const reglasDeCorreccionesDePeso = (): ReglaDeHecho[] => [
  new ReglaDePesoCorregido(),
  new ReglaDeCorreccionDePesoAnulada(),
];
