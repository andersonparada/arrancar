import type { CompraDelCosto, CostoDeEvento } from '../../../core/contratos/activos-fijos-puente.contratos.js';
import type { EventoParaRegla, OrigenDePartida } from './plan-de-hecho.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './reglas/libro-de-compras-registrado.js';
import { RECURSO_DE_CLASIFICACION_DE_COSTOS } from './salidas-de-la-puente.js';

/** Los cuatro nombres de los eventos que sacan costo de una línea de la puente o lo devuelven. */
export const EVENTOS_DE_CLASIFICACION = [
  'activos-fijos.linea_descartada',
  'activos-fijos.linea_devuelta',
  'activos-fijos.activo_capitalizado',
  'activos-fijos.mejora_capitalizada',
  'activos-fijos.costo_anulado',
] as const;

/** Lo que un evento movió de una línea, con dónde está su partida. */
export interface ClasificacionDelEvento {
  clave: string;
  tipo: 'salida' | 'vuelta';
  lineaId: string;
  origen: OrigenDePartida;
  montoCentavos: number;
  /** Solo en una salida: se dijo que el bien ya estaba en los saldos iniciales. */
  aSaldosIniciales: boolean;
}

interface DatosDeClasificacion extends Partial<CompraDelCosto> {
  descarteId?: string;
  causa?: string | null;
  tipoDeRegistro?: string;
  esReclasificacion?: boolean;
  clasificacionId?: string;
  compra?: CompraDelCosto | null;
  costos?: CostoDeEvento[];
}

const delCosto = (clave: string) => ({ modulo: RECURSO_DE_CLASIFICACION_DE_COSTOS, documentoId: clave });

/**
 * Un costo de una línea lleva partida propia si va a un bien de control con marca, o si es una nota sin marca aplicada a
 * un activo.
 */
const tienePartidaPropia = (compra: CompraDelCosto, tipoDeRegistro: string | undefined): boolean =>
  compra.enPuente === (tipoDeRegistro === 'bien_de_control');

function delDescarte(datos: DatosDeClasificacion, tipo: 'salida' | 'vuelta'): ClasificacionDelEvento[] {
  if (!datos.enPuente) return [];
  const clave = datos.descarteId!;
  const origen = { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoId! };
  const aSaldosIniciales = datos.causa === 'saldos_iniciales';
  return [{ clave, tipo, lineaId: datos.lineaId!, origen, montoCentavos: datos.costoCentavos!, aSaldosIniciales }];
}

function deLosCostos(datos: DatosDeClasificacion): ClasificacionDelEvento[] {
  if (datos.esReclasificacion) return [];
  return (datos.costos ?? []).flatMap(({ compra, clasificacionId: clave }) => {
    if (!compra || !tienePartidaPropia(compra, datos.tipoDeRegistro)) return [];
    const { lineaId, costoCentavos: montoCentavos } = compra;
    return [{ clave, tipo: 'salida', lineaId, origen: delCosto(clave), montoCentavos, aSaldosIniciales: false }];
  });
}

function deLaAnulacion({
  compra,
  clasificacionId,
  tipoDeRegistro,
  esReclasificacion,
}: DatosDeClasificacion): ClasificacionDelEvento[] {
  if (esReclasificacion || !compra || !clasificacionId || !tienePartidaPropia(compra, tipoDeRegistro)) return [];
  const { lineaId, costoCentavos: montoCentavos } = compra;
  const origen = delCosto(clasificacionId);
  return [{ clave: clasificacionId, tipo: 'vuelta', lineaId, origen, montoCentavos, aSaldosIniciales: false }];
}

/** Las clasificaciones de un evento (versión 2); los demás eventos y versiones no tienen ninguna. */
export function clasificacionesDelEvento(evento: EventoParaRegla): ClasificacionDelEvento[] {
  const datos = evento.datos as DatosDeClasificacion;
  if (evento.nombre === 'activos-fijos.linea_descartada') return delDescarte(datos, 'salida');
  if (evento.nombre === 'activos-fijos.linea_devuelta') return delDescarte(datos, 'vuelta');
  if (evento.version < 2) return [];
  if (evento.nombre === 'activos-fijos.costo_anulado') return deLaAnulacion(datos);
  return deLosCostos(datos);
}

/** Si el evento registró la salida con esa clave. */
export function registraLaSalida(evento: EventoParaRegla, clave: string): boolean {
  const datos = evento.datos as DatosDeClasificacion;
  if (datos.descarteId) return datos.descarteId === clave;
  return !datos.esReclasificacion && (datos.costos ?? []).some((costo) => costo.clasificacionId === clave);
}

/**
 * La compra o nota de la que sale una partida de clasificación (la accesoria de un descarte o su vuelta, o la de un costo
 * de una línea); `null` en el lado del activo y en los costos manuales.
 */
export function compraDeLaClasificacion(
  evento: EventoParaRegla,
  origen: { modulo: string | null; documentoId: string | null },
): Pick<CompraDelCosto, 'documentoId' | 'enPuente'> | null {
  const datos = evento.datos as DatosDeClasificacion;
  if (datos.descarteId) return { documentoId: datos.documentoId!, enPuente: datos.enPuente! };
  if (origen.modulo !== RECURSO_DE_CLASIFICACION_DE_COSTOS) return null;
  if (datos.clasificacionId === origen.documentoId) return datos.compra ?? null;
  return datos.costos?.find((costo) => costo.clasificacionId === origen.documentoId)?.compra ?? null;
}
