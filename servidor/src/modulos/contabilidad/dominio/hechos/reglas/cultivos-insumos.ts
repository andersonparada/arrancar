import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { conSigno, cuentaDelDestino, ORIGENES_DE_CULTIVOS } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { planDePartida, tipoDe } from './inventarios-comunes.js';

type Insumos = EventosDominio['cultivos.insumos_aplicados'];
type Recalculo = EventosDominio['cultivos.insumos_recalculados'];

const VARIACION = 'variacion_de_produccion_agricola';

const suma = (montos: readonly number[]) => montos.reduce((total, monto) => total + monto, 0);

/** La línea del ciclo (en proceso o en formación), con su signo. */
function enProceso(datos: Insumos | Recalculo, centavos: number, evento: EventoParaRegla): LineaPlanificada {
  const cuenta = cuentaDelDestino(datos, evento.nombre);
  return conSigno(cuenta.rol, centavos, { llave: cuenta.llave, localidadId: datos.localidadId });
}

/**
 * Las líneas de una aplicación (`sentido` 1) o de su anulación (-1): el ciclo por el costo, la variación por lo que el
 * recálculo llevó allí y el inventario de cada tipo por la suma de ambos. Con la variación negativa cambia de lado.
 */
function lineasDeInsumos(datos: Insumos, sentido: 1 | -1, evento: EventoParaRegla): LineaPlanificada[] {
  const { renglones, localidadId } = datos;
  const costo = suma(renglones.map((r) => r.costoCentavos));
  const variacion = suma(renglones.map((r) => r.variacionCentavos));
  return [
    enProceso(datos, sentido * costo, evento),
    conSigno(VARIACION, sentido * variacion, { localidadId }),
    ...renglones.map((r) =>
      conSigno('inventario', -sentido * (r.costoCentavos + r.variacionCentavos), {
        llave: tipoDe(r.tipoDeInventario, evento),
      }),
    ),
  ];
}

function partidaDeInsumos(
  datos: Insumos,
  { evento, sentido, glosa }: { evento: EventoParaRegla; sentido: 1 | -1; glosa: string },
): PartidaPlanificada {
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe(glosa),
    origen: { modulo: ORIGENES_DE_CULTIVOS.aplicaciones, documentoId: datos.aplicacionId },
    lineas: lineasDeInsumos(datos, sentido, evento),
  };
}

/** Los insumos salen de la bodega al ciclo: Debe «en proceso» (o «en formación»), Haber el inventario de cada tipo. */
export class ReglaDeInsumosAplicados implements ReglaDeHecho {
  readonly nombres = ['cultivos.insumos_aplicados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Insumos>(evento);
    return planDePartida(partidaDeInsumos(datos, { evento, sentido: 1, glosa: 'Insumos aplicados a Cultivos' }));
  }
}

/**
 * Se anuló la aplicación: no es la reversa de la primera partida, porque el recálculo pudo haber cambiado lo que cargó el
 * ciclo y lo que fue a variación. Debe el inventario por `costo + variación`; Haber «en proceso» y variación por lo suyo.
 */
export class ReglaDeAplicacionAnulada implements ReglaDeHecho {
  readonly nombres = ['cultivos.aplicacion_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Insumos>(evento);
    const partida = partidaDeInsumos(datos, { evento, sentido: -1, glosa: 'Aplicación de insumos anulada' });
    return planDePartida({ ...partida, accesoria: true });
  }
}

/**
 * Un recálculo del costo de un insumo ya aplicado: al ciclo abierto o a variación, contra el inventario de su tipo. La
 * partida se sabe, pero espera: lo que originó el recálculo (costos adicionales y rebajas) todavía no llega a
 * Inventarios en Contabilidad (CT-INV-b), y asentar solo este lado descuadraría el inventario.
 */
export class ReglaDeInsumosRecalculados implements ReglaDeHecho {
  readonly nombres = ['cultivos.insumos_recalculados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Recalculo>(evento);
    const monto = datos.diferenciaCentavos;
    if (monto === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const contraparte =
      datos.tratamiento === 'al_ciclo'
        ? enProceso(datos, monto, evento)
        : conSigno(VARIACION, monto, { localidadId: datos.localidadId });
    const inventario = conSigno('inventario', -monto, { llave: tipoDe(datos.tipoDeInventario, evento) });
    return {
      tipo: 'en_espera',
      codigo: 'recalculo_pendiente_de_inventarios',
      detalle: 'El recálculo del costo de un insumo se contabiliza cuando Inventarios asiente sus recálculos.',
      partidas: [
        {
          fechaDelHecho: datos.fecha,
          glosa: glosaDe('Recálculo de un insumo aplicado'),
          origen: { modulo: ORIGENES_DE_CULTIVOS.aplicaciones, documentoId: datos.aplicacionId },
          lineas: [contraparte, inventario],
          accesoria: true,
        },
      ],
    };
  }
}
