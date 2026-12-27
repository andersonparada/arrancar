import { COLUMNAS_DE_AUTORIZACION, type TipoDeAutorizacion } from '../../../dominio/embargos/datos-de-autorizacion.js';
import type { ColumnasDeLaOrden, UbicacionDeOrden } from '../../puertos/puertos-de-embargos.js';
import type { SolicitudesDeEmbargo } from './solicitudes-de-embargo.js';

export interface CambioPedido {
  ubicacion: UbicacionDeOrden;
  /** Lo guardado hoy de cada columna que viene en `nuevo`. */
  anterior: ColumnasDeLaOrden;
  nuevo: ColumnasDeLaOrden;
  motivo: string;
  /** La que ordena cambiar a quién se entrega, o la que aclara la clase. */
  resolucionId?: string | null | undefined;
  /** El documento que respalda la corrección de lo que la orden pide o de su clase. */
  documentoDeRespaldo?: string | undefined;
}

export interface CambioRevisado {
  tipos: TipoDeAutorizacion[];
  /** Las columnas que esperan a otra persona. */
  retenidas: ReadonlySet<string>;
  /** Las que cambian y se pueden escribir ya. */
  directas: ColumnasDeLaOrden;
}

const CON_DOCUMENTO: readonly TipoDeAutorizacion[] = ['corregir_lo_que_pide', 'corregir_clase'];

const CON_RESOLUCION: readonly TipoDeAutorizacion[] = ['cambiar_entrega', 'corregir_clase'];

const elegir = (columnas: ColumnasDeLaOrden, nombres: readonly string[]): ColumnasDeLaOrden =>
  Object.fromEntries(nombres.map((nombre) => [nombre, columnas[nombre]]));

/**
 * Deja una solicitud por cada tipo que la base diga que pide segunda persona, con solo lo que cambia.
 * @throws SolicitudYaPendiente
 */
export async function pedirLoQueNoHaceUnaSola(
  solicitudes: SolicitudesDeEmbargo,
  { ubicacion, anterior, nuevo, motivo, resolucionId, documentoDeRespaldo }: CambioPedido,
): Promise<CambioRevisado> {
  const distintas = Object.keys(nuevo).filter((columna) => anterior[columna] !== nuevo[columna]);
  const tipos = await solicitudes.reglas.tiposPorAutorizar(ubicacion.descuentoId, elegir(nuevo, distintas));
  const retenidas = new Set<string>();
  for (const tipo of tipos) {
    const suyas = distintas.filter((columna) => COLUMNAS_DE_AUTORIZACION[tipo]?.includes(columna));
    suyas.forEach((columna) => retenidas.add(columna));
    const cambio = { anterior: elegir(anterior, suyas), nuevo: elegir(nuevo, suyas) };
    const conResolucion = CON_RESOLUCION.includes(tipo) ? { resolucionId: resolucionId ?? null } : {};
    const conDocumento = CON_DOCUMENTO.includes(tipo) ? { documentoDeRespaldo: documentoDeRespaldo ?? null } : {};
    await solicitudes.pedir({ ...ubicacion, tipo, motivo, cambio, ...conResolucion, ...conDocumento });
  }
  const libres = distintas.filter((columna) => !retenidas.has(columna));
  return { tipos, retenidas, directas: elegir(nuevo, libres) };
}
