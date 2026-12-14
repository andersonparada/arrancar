import { DESTINOS_DE_SALIDA, USOS_DE_LA_OBRA, type DestinoDeSalida, type UsoDeLaObra } from './documento.js';
import { DestinoNoDisponible, DocumentoInvalido } from './errores-de-kardex.js';
import {
  exigirRenglones,
  textoOpcional,
  type EscritoComun,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

export interface SalidaEscrita extends EscritoComun {
  destino: DestinoDeSalida;
  /** Obligatorio en `gasto` y en `mantenimiento_de_activo_fijo`; Contabilidad sacará la cuenta del concepto. */
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  /** El activo de `obra_de_activo_fijo` (en construcción) o de `mantenimiento_de_activo_fijo` (INV-AF). */
  activoFijoId: string | null;
  /** Solo con `obra_de_activo_fijo` (U-6): si es material de la obra o mercadería de la empresa para uso propio. */
  usoDeLaObra?: UsoDeLaObra | null;
  /** Pedir `usoDeLaObra` en la salida a obra (`inventarios.salidas.exigir_uso_de_la_obra`); por omisión sí. */
  exigirUsoDeLaObra?: boolean;
  /** Quien recibe lo que sale (firma de la boleta). */
  entregadoA: string | null;
  /** Si Libro de compras está activo en la cuenta: define si vale `gasto` (con libro) o `consumo_interno` (sin él). */
  conLibroDeCompras: boolean;
  /** Si Activos fijos está activo en la cuenta: sin él no se ofrecen los destinos de obra y mantenimiento. */
  conActivosFijos: boolean;
}

/** Los destinos que ligan la salida a un activo fijo (§3.7, §4.3). */
const DESTINOS_DE_ACTIVO_FIJO: readonly DestinoDeSalida[] = ['obra_de_activo_fijo', 'mantenimiento_de_activo_fijo'];

/** Si el destino liga la salida a un activo fijo. */
export const esDestinoDeActivoFijo = (destino: DestinoDeSalida | null): boolean =>
  destino !== null && DESTINOS_DE_ACTIVO_FIJO.includes(destino);

/** Solo el gasto y el mantenimiento llevan concepto de gasto: la obra y el consumo interno no. */
const llevaConcepto = (destino: DestinoDeSalida): boolean =>
  destino === 'gasto' || destino === 'mantenimiento_de_activo_fijo';

/** El destino existe y se puede usar en esta cuenta: los de activos fijos, con Activos fijos activo. */
function exigirDestinoDisponible(datos: SalidaEscrita): void {
  const { destino, conLibroDeCompras } = datos;
  if (!(DESTINOS_DE_SALIDA as readonly string[]).includes(destino))
    throw new DocumentoInvalido('El destino de la salida no es válido.');
  if (esDestinoDeActivoFijo(destino) && !datos.conActivosFijos) throw new DestinoNoDisponible();
  if (destino === 'consumo_interno' && conLibroDeCompras) {
    throw new DocumentoInvalido('El consumo interno solo se usa sin Libro de compras: con él, saque a gasto.');
  }
}

/** Lo que cada destino pide: el concepto de gasto y, en los de activos fijos, el activo. */
function exigirDatosDelDestino(datos: SalidaEscrita): void {
  const { destino, conceptoDeGastoId, activoFijoId } = datos;
  if (llevaConcepto(destino) && !conceptoDeGastoId) {
    throw new DocumentoInvalido('Elija el concepto de gasto: este destino lo necesita.');
  }
  if (esDestinoDeActivoFijo(destino) && !activoFijoId) {
    throw new DocumentoInvalido('Elija el activo al que va la salida.');
  }
  if (destino === 'obra_de_activo_fijo') exigirUsoDeLaObra(datos);
}

/** El uso de la obra, si se pide, es uno de los dos; si la empresa no lo pide y falta, queda como material de obra. */
function exigirUsoDeLaObra({ usoDeLaObra, exigirUsoDeLaObra: exigir = true }: SalidaEscrita): void {
  const valido = !!usoDeLaObra && USOS_DE_LA_OBRA.includes(usoDeLaObra);
  if (!valido && (exigir || usoDeLaObra)) {
    throw new DocumentoInvalido('Diga si lo que sale es material de obra o mercadería para uso propio.');
  }
}

/** Las salidas no llevan costo escrito: lo calcula el método de costeo. */
const sinCosto = (renglon: RenglonDePlan): RenglonDePlan => ({ ...renglon, costoTotal: 0n });

/**
 * Revisa una salida por consumo (§3.7, §6.5): destino disponible; a gasto o mantenimiento, su concepto de gasto y, a obra
 * o mantenimiento, su activo. Una salida lleva un solo destino; si una requisición abarca varios, son varias salidas.
 * @throws DocumentoInvalido o DestinoNoDisponible si algo no se cumple.
 */
export function planDeSalida(datos: SalidaEscrita): PlanDeDocumento {
  exigirRenglones(datos.renglones);
  exigirDestinoDisponible(datos);
  exigirDatosDelDestino(datos);
  return {
    clase: 'salida_por_consumo',
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    causa: null,
    destino: datos.destino,
    conceptoDeGastoId: llevaConcepto(datos.destino) ? datos.conceptoDeGastoId : null,
    localidadId: datos.localidadId,
    departamentoId: datos.departamentoId,
    activoFijoId: esDestinoDeActivoFijo(datos.destino) ? datos.activoFijoId : null,
    usoDeLaObra: datos.destino === 'obra_de_activo_fijo' ? (datos.usoDeLaObra ?? 'material_de_obra') : null,
    entregadoA: textoOpcional(datos.entregadoA, 'Entregado a', 150),
    soporte: null,
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    renglones: datos.renglones.map(sinCosto),
    avisos: [],
  };
}
