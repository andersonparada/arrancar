import type {
  DatosDeInsumosRecalculados,
  DatosDeInsumosRecalculadosV1,
  RenglonDeInsumoRecalculado,
} from '../../../../core/contratos/cultivos.contratos.js';
import { HechoIncompleto, VersionNoSoportada } from '../errores-de-hechos.js';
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
import { ORIGENES_DE_INVENTARIOS, tipoDe } from './inventarios-comunes.js';

type Cambio = Omit<
  RenglonDeInsumoRecalculado,
  'recalculoId' | 'movimientoId' | 'articuloId' | 'cicloId' | 'documentoDeCostoId' | 'restituyeAId'
>;

/** La versión 1 no decía de qué documento venía el costo. */
type CambioDeAplicacion = Cambio & { aplicacionId: string; documentoDeCostoId?: string | null };

const VERSION = 2;
const VARIACION = 'variacion_de_produccion_agricola';

/** La cuenta a la que llega el monto: el ciclo o la variación. Nula si no cambia de cuenta. */
function destinoDe(cambio: Cambio, evento: EventoParaRegla): LineaPlanificada | null {
  const { tratamiento, contrapartida, localidadId, diferenciaCentavos } = cambio;
  if (tratamiento === 'a_variacion')
    return contrapartida === 'variacion' ? null : conSigno(VARIACION, diferenciaCentavos, { localidadId });
  const cuenta = cuentaDelDestino(cambio, evento.nombre);
  return conSigno(cuenta.rol, diferenciaCentavos, { llave: cuenta.llave, localidadId });
}

/** De dónde sale: el inventario de su tipo (el costo propio) o la variación (un reparto o una devolución). */
function origenDe(cambio: Cambio, evento: EventoParaRegla): LineaPlanificada {
  const { contrapartida, localidadId, diferenciaCentavos } = cambio;
  if (contrapartida === 'variacion') return conSigno(VARIACION, -diferenciaCentavos, { localidadId });
  return conSigno('inventario', -diferenciaCentavos, { llave: tipoDe(cambio.tipoDeInventario, evento) });
}

/** Lo de la aplicación se busca en ella; lo que sale de variación, primero en el documento que lo puso ahí. */
function corrigiendo(linea: LineaPlanificada, cambio: CambioDeAplicacion, documentoDeCosto: boolean) {
  if (linea.rol === 'inventario') return linea;
  const aplicacion = { modulo: ORIGENES_DE_CULTIVOS.aplicaciones, documentoId: cambio.aplicacionId };
  const { documentoDeCostoId: documentoId } = cambio;
  if (!documentoDeCosto || !documentoId) return { ...linea, corrigeA: [aplicacion] };
  return { ...linea, corrigeA: [{ modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId }, aplicacion] };
}

function lineasDe(cambio: CambioDeAplicacion, evento: EventoParaRegla): LineaPlanificada[] {
  if (cambio.tratamiento === 'desde_variacion' && cambio.contrapartida === 'inventario')
    throw new HechoIncompleto(evento.nombre, 'contrapartida');
  const destino = cambio.diferenciaCentavos === 0 ? null : destinoDe(cambio, evento);
  if (!destino) return [];
  return [corrigiendo(destino, cambio, false), corrigiendo(origenDe(cambio, evento), cambio, true)];
}

/** La versión 1 traía un solo insumo en la raíz y no decía de dónde salía: siempre era del inventario. */
function cambiosDe(evento: EventoParaRegla): CambioDeAplicacion[] {
  if (evento.version > VERSION) throw new VersionNoSoportada(evento.nombre, evento.version);
  if (evento.version < VERSION)
    return [{ ...datosDelEvento<DatosDeInsumosRecalculadosV1>(evento), contrapartida: 'inventario' }];
  const { renglones } = datosDelEvento<DatosDeInsumosRecalculados>(evento);
  if (!renglones?.length) throw new HechoIncompleto(evento.nombre, 'renglones');
  return renglones;
}

/** Una partida por aplicación y fecha: la del auxiliar. */
function partidasDe(evento: EventoParaRegla): PartidaPlanificada[] {
  const partidas = new Map<string, PartidaPlanificada>();
  for (const cambio of cambiosDe(evento)) {
    const lineas = lineasDe(cambio, evento);
    if (lineas.length === 0) continue;
    const llave = `${cambio.aplicacionId} ${cambio.fecha}`;
    const partida = partidas.get(llave) ?? {
      fechaDelHecho: cambio.fecha,
      glosa: glosaDe('Recálculo de un insumo aplicado'),
      origen: { modulo: ORIGENES_DE_CULTIVOS.aplicaciones, documentoId: cambio.aplicacionId },
      accesoria: true,
      lineas: [],
    };
    partidas.set(llave, { ...partida, lineas: [...partida.lineas, ...lineas] });
  }
  return [...partidas.values()];
}

/**
 * El costo de insumos ya aplicados cambió (un recálculo, un flete, una rebaja o lo que vuelve al reabrir): va al ciclo
 * o a variación, contra el inventario de su tipo o contra la variación (CU-CT-c §9.1). Es accesoria: corrige la
 * aplicación, no es su alta. Las partidas del evento se asientan todas o ninguna.
 */
export class ReglaDeInsumosRecalculados implements ReglaDeHecho {
  readonly nombres = ['cultivos.insumos_recalculados'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const partidas = partidasDe(evento);
    const [primera] = partidas;
    if (!primera) return { tipo: 'sin_partida', fechaDelHecho: datosDelEvento<{ fecha: string }>(evento).fecha };
    return partidas.length === 1 ? { tipo: 'partida', partida: primera } : { tipo: 'partidas', partidas };
  }
}
