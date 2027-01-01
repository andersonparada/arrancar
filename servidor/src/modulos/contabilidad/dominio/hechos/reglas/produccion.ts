import { CLASES_DE_COSTO } from '../../../../core/contratos/produccion.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { reglasDeCultivos } from './cultivos-catalogo.js';
import { glosaDe } from './glosas.js';
import { inventario, planDePartida, tipoDe } from './inventarios-comunes.js';
import { reglasDeCorreccionesDePeso } from './produccion-correcciones.js';
import { reglasDeCostosDeProduccion } from './produccion-costos.js';

type Terminada = EventosDominio['produccion.orden_terminada'];
type Anulada = EventosDominio['produccion.orden_anulada'];

/** El recurso de Producción que es origen de partidas (`<modulo>.<plural>`): con él se reversa lo que se anula. */
export const ORIGEN_DE_ORDENES = 'produccion.ordenes';

const pasadoAProduccion = (llave: string, centavos: number): LineaPlanificada => ({
  rol: 'costos_pasados_a_produccion',
  llave,
  debe: 0,
  haber: centavos,
});

/** El producto al Debe de su inventario; al Haber cada ingrediente y lo que se sumó de sueldos y gas. */
function lineasDelLote(datos: Terminada, evento: EventoParaRegla): LineaPlanificada[] {
  const movimientos = datos.movimientos
    .filter((movimiento) => movimiento.costoCentavos > 0)
    .map(({ tipo, costoCentavos, tipoDeInventario }) =>
      inventario(
        tipoDe(tipoDeInventario, evento),
        tipo === 'entrada' ? { debe: costoCentavos } : { haber: costoCentavos },
      ),
    );
  const gastos = [
    pasadoAProduccion(CLASES_DE_COSTO.manoDeObra.llave, datos.manoDeObraCentavos),
    pasadoAProduccion(CLASES_DE_COSTO.gastosIndirectos.llave, datos.gastosIndirectosCentavos),
  ].filter((linea) => linea.haber > 0);
  return [...movimientos, ...gastos];
}

/** Un lote hecho. «Se perdió todo» no tiene partida: lo perdido sale por su ajuste de Inventarios. */
export class ReglaDeOrdenTerminada implements ReglaDeHecho {
  readonly nombres = ['produccion.orden_terminada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Terminada>(evento);
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe(`Lote de producción ${datos.numero}`),
      origen: { modulo: ORIGEN_DE_ORDENES, documentoId: datos.ordenId },
      lineas: lineasDelLote(datos, evento),
    });
  }
}

/** Se anuló el lote: la partida contraria. */
export class ReglaDeOrdenAnulada implements ReglaDeHecho {
  readonly nombres = ['produccion.orden_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { fecha, ordenId } = datosDelEvento<Anulada>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: fecha,
        origen: { modulo: ORIGEN_DE_ORDENES, documentoId: ordenId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Lote de producción anulado',
      },
    };
  }
}

/** Las reglas de lo que se produce aquí: lo del campo y lo de las recetas. */
export const reglasDeCultivosYProduccion = (): ReglaDeHecho[] => [
  ...reglasDeCultivos(),
  new ReglaDeOrdenTerminada(),
  new ReglaDeOrdenAnulada(),
  ...reglasDeCostosDeProduccion(),
  ...reglasDeCorreccionesDePeso(),
];
