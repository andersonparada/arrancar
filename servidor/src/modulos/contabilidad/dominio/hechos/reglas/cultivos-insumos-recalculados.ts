import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto, VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { conSigno, cuentaDelDestino, ORIGENES_DE_CULTIVOS } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { planDePartida, tipoDe } from './inventarios-comunes.js';

type Recalculo = EventosDominio['cultivos.insumos_recalculados'];

const VERSION = 2;
const VARIACION = 'variacion_de_produccion_agricola';

/** La cuenta a la que llega el monto: el ciclo o la variación. Nula si no cambia de cuenta. */
function destinoDe(datos: Recalculo, evento: EventoParaRegla): LineaPlanificada | null {
  const { tratamiento, contrapartida, localidadId, diferenciaCentavos } = datos;
  if (tratamiento === 'a_variacion')
    return contrapartida === 'variacion' ? null : conSigno(VARIACION, diferenciaCentavos, { localidadId });
  const cuenta = cuentaDelDestino(datos, evento.nombre);
  return conSigno(cuenta.rol, diferenciaCentavos, { llave: cuenta.llave, localidadId });
}

/** De dónde sale: el inventario de su tipo (el costo propio) o la variación (un reparto o una devolución). */
function origenDe(datos: Recalculo, evento: EventoParaRegla): LineaPlanificada {
  const { contrapartida, localidadId, diferenciaCentavos } = datos;
  if (contrapartida === 'variacion') return conSigno(VARIACION, -diferenciaCentavos, { localidadId });
  return conSigno('inventario', -diferenciaCentavos, { llave: tipoDe(datos.tipoDeInventario, evento) });
}

/** La versión 1 no decía de dónde salía: siempre era del inventario. */
function datosVigentes(evento: EventoParaRegla): Recalculo {
  if (evento.version > VERSION) throw new VersionNoSoportada(evento.nombre, evento.version);
  const datos = datosDelEvento<Recalculo>(evento);
  const contrapartida = datos.contrapartida ?? 'inventario';
  if (datos.tratamiento === 'desde_variacion' && contrapartida === 'inventario')
    throw new HechoIncompleto(evento.nombre, 'contrapartida');
  return { ...datos, contrapartida };
}

/**
 * El costo de un insumo ya aplicado cambió (un recálculo, un flete, una rebaja o lo que vuelve al reabrir): va al ciclo
 * o a variación, contra el inventario de su tipo o contra la variación (CU-CT-c §9.1). Es accesoria: corrige la
 * aplicación, no es su alta.
 */
export class ReglaDeInsumosRecalculados implements ReglaDeHecho {
  readonly nombres = ['cultivos.insumos_recalculados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosVigentes(evento);
    const destino = datos.diferenciaCentavos === 0 ? null : destinoDe(datos, evento);
    if (!destino) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return planDePartida({
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Recálculo de un insumo aplicado'),
      origen: { modulo: ORIGENES_DE_CULTIVOS.aplicaciones, documentoId: datos.aplicacionId },
      lineas: [destino, origenDe(datos, evento)],
      accesoria: true,
    });
  }
}
