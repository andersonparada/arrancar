import { proporcion } from './costeo/escalas.js';
import { deDiezmilesimas } from './decimales.js';
import { llevaOrigenLaSalida, type DestinoDeSalida } from './documento.js';
import {
  ErrorDeRegistroDeObra,
  ErrorDeRegistroDeOtroModulo,
  ErrorDeRegistroEnMesAbierto,
  ErrorDeRegistroMayorQueLaSalida,
  ErrorDeRegistroSinSalida,
} from './errores-de-ajuste.js';

/** La salida que un `error_de_registro` corrige, tal como está en el kardex (V-6). */
export interface SalidaCorregible {
  movimientoId: string;
  documentoId: string;
  /** La clase del documento de la salida: consumo, salida especial o ajuste (un faltante). */
  claseDelDocumento: string;
  articuloId: string;
  loteId: string | null;
  /** La bodega donde salió: el error de registro se corrige en esa misma bodega. */
  bodegaId: string;
  fecha: string;
  vigente: boolean;
  /** Diezmilésimas, en positivo. */
  cantidad: bigint;
  /** Centavos, en positivo: lo que costó al método. */
  costoTotal: bigint;
  /** Lo que ya corrigen otros errores de registro vigentes. */
  yaCorregido: bigint;
  destino: DestinoDeSalida | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  activoFijoId: string | null;
  /** La causa de la salida especial o del faltante, y si el faltante tenía soporte (para revertirlo donde fue). */
  causa?: string | null;
  conSoporte?: boolean | null;
}

export interface CorreccionPedida {
  articuloId: string;
  bodegaId: string;
  loteId: string | null;
  /** Diezmilésimas, en positivo. */
  cantidad: bigint;
}

/** Si el mes de la salida ya se cerró: la corrección solo se admite entonces (decisión del arquitecto, VC-3). */
export interface SituacionDelMes {
  salidaEnMesCerrado: boolean;
}

/** Las salidas que un error de registro puede corregir (§6.9): no una devolución a proveedor ni la mitad de un traslado. */
const CLASES_CORREGIBLES: readonly string[] = ['salida_por_consumo', 'salida_especial', 'ajuste'];

function exigirSalidaDelMismoArticulo(salida: SalidaCorregible | null, pedida: CorreccionPedida): SalidaCorregible {
  const delMismo =
    salida?.articuloId === pedida.articuloId && salida.loteId === pedida.loteId && salida.bodegaId === pedida.bodegaId;
  const sirve = salida && salida.vigente && delMismo && CLASES_CORREGIBLES.includes(salida.claseDelDocumento);
  if (!sirve) throw new ErrorDeRegistroSinSalida();
  return salida;
}

/**
 * Revisa que la salida admita la corrección (§6.9): vigente y del mismo artículo, lote y bodega, no a obra o uso propio
 * (INV-A16), en un mes ya cerrado y que la cantidad no pase de lo que salió menos lo ya corregido.
 * @throws ErrorDeRegistroSinSalida, ErrorDeRegistroDeObra, ErrorDeRegistroEnMesAbierto, ErrorDeRegistroMayorQueLaSalida.
 */
export function exigirCorreccionValida(
  datos: { salida: SalidaCorregible | null; pedida: CorreccionPedida } & SituacionDelMes,
): SalidaCorregible {
  const salida = exigirSalidaDelMismoArticulo(datos.salida, datos.pedida);
  if (salida.destino === 'obra_de_activo_fijo') throw new ErrorDeRegistroDeObra();
  if (llevaOrigenLaSalida(salida.destino)) throw new ErrorDeRegistroDeOtroModulo();
  if (!datos.salidaEnMesCerrado) throw new ErrorDeRegistroEnMesAbierto();
  const disponible = salida.cantidad - salida.yaCorregido;
  if (datos.pedida.cantidad > disponible) throw new ErrorDeRegistroMayorQueLaSalida(deDiezmilesimas(disponible));
  return salida;
}

/** El costo de la corrección: el de la salida que corrige, en proporción a lo que se devuelve (V-6). */
export function costoDeLaCorreccion(salida: SalidaCorregible, cantidad: bigint): bigint {
  return proporcion(salida.costoTotal, cantidad, salida.cantidad);
}
