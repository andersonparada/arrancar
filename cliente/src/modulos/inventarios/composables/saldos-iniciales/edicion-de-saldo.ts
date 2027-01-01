import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeSaldoInicial, SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { esCantidadPositiva, esMontoValido } from '../compartido/cantidades';

/** El renglón de saldo inicial mientras se escribe; con `id` se corrige el renglón existente. */
export interface EdicionDeSaldo {
  abierta: boolean;
  id: string | null;
  articuloId: string | null;
  bodegaId: string | null;
  loteCodigo: string;
  loteVencimiento: string;
  cantidad: string;
  /** `null` es la unidad base del artículo. */
  unidadId: string | null;
  costoTotal: string;
  /** Vacía: el día del saldo. */
  fechaDeCapa: string;
}

/** Lo que el artículo elegido pide del lote. */
export interface ReglasDelLote {
  manejaLotes: boolean;
  manejaVencimiento: boolean;
}

export const saldoVacio = (bodegaId: string | null = null): EdicionDeSaldo => ({
  abierta: false,
  id: null,
  articuloId: null,
  bodegaId,
  loteCodigo: '',
  loteVencimiento: '',
  cantidad: '',
  unidadId: null,
  costoTotal: '',
  fechaDeCapa: '',
});

/**
 * La edición de un renglón existente. La unidad base se muestra como `null` (así la ofrece el selector) y la fecha de
 * capa que es la del propio saldo queda vacía: si la fecha de inicio cambia, la capa la sigue.
 */
export function edicionDeSaldo(
  saldo: SaldoInicial,
  unidadBaseId: string | null,
  fechaDelSaldo: string | null,
): EdicionDeSaldo {
  return {
    abierta: true,
    id: saldo.id,
    articuloId: saldo.articuloId,
    bodegaId: saldo.bodegaId,
    loteCodigo: saldo.loteCodigo ?? '',
    loteVencimiento: saldo.loteVencimiento ?? '',
    cantidad: saldo.cantidad,
    unidadId: saldo.unidadId === unidadBaseId ? null : saldo.unidadId,
    costoTotal: saldo.costoTotal ?? '',
    fechaDeCapa: saldo.fechaDeCapa === fechaDelSaldo ? '' : saldo.fechaDeCapa,
  };
}

/** Lo que se manda. El lote solo viaja si el artículo lo maneja, y el vencimiento solo si lo maneja. */
export function datosDeSaldo(edicion: EdicionDeSaldo, reglas: ReglasDelLote): DatosDeSaldoInicial {
  const lote = reglas.manejaLotes ? textoONulo(edicion.loteCodigo) : null;
  return {
    articuloId: edicion.articuloId ?? '',
    bodegaId: edicion.bodegaId ?? '',
    loteCodigo: lote,
    loteVencimiento: lote && reglas.manejaVencimiento ? textoONulo(edicion.loteVencimiento) : null,
    cantidad: textoDeEdicion(edicion.cantidad).trim(),
    unidadId: edicion.unidadId,
    costoTotal: textoDeEdicion(edicion.costoTotal).trim(),
    fechaDeCapa: textoONulo(edicion.fechaDeCapa),
  };
}

function erroresDelLote(edicion: EdicionDeSaldo, reglas: ReglasDelLote): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!reglas.manejaLotes) return errores;
  if (!textoONulo(edicion.loteCodigo))
    errores.loteCodigo = 'Escriba el código del lote: este artículo se maneja por lotes.';
  if (reglas.manejaVencimiento && !textoONulo(edicion.loteVencimiento)) {
    errores.loteVencimiento = 'Escriba cuándo vence el lote: este artículo maneja vencimiento.';
  }
  return errores;
}

/**
 * Lo que falta o está mal antes de molestar al servidor, por campo y con cómo corregirlo. Las reglas de negocio (carga
 * abierta, repetidos, fecha de la capa) las decide el servidor.
 */
export function erroresDeSaldo(edicion: EdicionDeSaldo, reglas: ReglasDelLote): Record<string, string> {
  const errores = erroresDelLote(edicion, reglas);
  if (!edicion.articuloId) errores.articuloId = 'Elija el artículo.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija la bodega donde está.';
  if (!esCantidadPositiva(edicion.cantidad)) {
    errores.cantidad = 'Escriba una cantidad mayor que cero, con hasta 4 decimales.';
  }
  if (!esMontoValido(edicion.costoTotal)) {
    errores.costoTotal = 'Escriba el costo total de lo que había, con hasta 2 decimales (por ejemplo 1250.50).';
  }
  return errores;
}

/** El vencimiento del lote que ya existe con ese código (sin distinguir mayúsculas), para no escribirlo dos veces. */
export function vencimientoDelLote(
  lotes: { codigo: string; fechaDeVencimiento: string | null }[],
  codigo: string,
): string | null {
  const buscado = codigo.trim().toUpperCase();
  if (!buscado) return null;
  return lotes.find((lote) => lote.codigo.toUpperCase() === buscado)?.fechaDeVencimiento ?? null;
}

/**
 * Qué vencimiento queda al cambiar el código del lote. Si el código coincide con un lote que existe, se propone su
 * vencimiento (solo si el campo está vacío o aún tiene lo propuesto antes). Si deja de coincidir, se quita lo que
 * se había propuesto; lo que escribió la persona nunca se toca.
 */
export function vencimientoPropuesto(
  lotes: { codigo: string; fechaDeVencimiento: string | null }[],
  codigo: string,
  estado: { vencimiento: string; propuesto: string },
): { vencimiento: string; propuesto: string } {
  const vence = vencimientoDelLote(lotes, codigo) ?? '';
  const sigueSiendoPropuesto = estado.vencimiento === estado.propuesto;
  if (vence && (!estado.vencimiento || sigueSiendoPropuesto)) return { vencimiento: vence, propuesto: vence };
  if (!vence && estado.propuesto && sigueSiendoPropuesto) return { vencimiento: '', propuesto: '' };
  return estado;
}

/** El lote con que se propone lo que ya se había cosechado antes de empezar a usar la aplicación. */
export const LOTE_DE_LO_YA_COSECHADO = 'Cosecha anterior';

/**
 * El código de lote que se propone al agregar un renglón: solo para un producto propio (terminado) que se maneja por
 * lotes y con Cultivos activo; es una propuesta que se puede cambiar. En lo demás, vacío.
 */
export function lotePropuesto(
  articulo: { manejaLotes: boolean; tipoDeInventario: string } | null | undefined,
  conCultivos: boolean,
): string {
  if (!conCultivos || !articulo?.manejaLotes) return '';
  return articulo.tipoDeInventario === 'producto_terminado' ? LOTE_DE_LO_YA_COSECHADO : '';
}

/** La ayuda de un artículo según su tipo: lo que parece de uso permanente va a Activos fijos (§8). */
export function ayudaDeTipo(tipo: string | null): string | null {
  if (tipo !== 'repuestos' && tipo !== 'suministros') return null;
  return 'Si es un equipo de reserva o un repuesto importante que ya estaba en la empresa, va entre los bienes de la empresa y no en la bodega.';
}
