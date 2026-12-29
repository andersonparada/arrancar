/**
 * Lo que el mostrador hace con el catálogo que le llega: qué formas se ofrecen, cómo se buscan los productos y qué
 * pide cada respuesta del servidor. Aquí solo se ordena y se filtra lo que el servidor ya declaró; las reglas de negocio
 * (permisos, topes, motivo) las decide el servidor y el mostrador reacciona a su respuesta.
 */
import { normalizarTexto } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { FormaDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import type { AccionAAutorizar } from '../servicios/autorizaciones.api';

export const porNombre = <T extends { nombre: string }>(registros: readonly T[]): T[] =>
  [...registros].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Las formas activas que la configuración ofrece a esta caja y a este usuario, por nombre. */
export function formasDeLaCaja(formas: readonly FormaDelMostrador[], cajaId: string, usuarioId: string) {
  const ofrecidas = formas.filter(
    (forma) =>
      forma.activa &&
      (forma.aplicaATodasLasCajas || forma.cajas.some((caja) => caja.cajaId === cajaId)) &&
      (forma.aplicaATodosLosUsuarios || forma.usuarios.includes(usuarioId)),
  );
  return porNombre(ofrecidas);
}

/** La forma que la caja usa por omisión; si no hay, la primera por nombre. */
export function formaPredeterminada(formas: readonly FormaDelMostrador[], cajaId: string): FormaDelMostrador | null {
  const propia = formas.find((forma) => forma.cajas.some((caja) => caja.cajaId === cajaId && caja.predeterminada));
  return propia ?? formas.find((forma) => !forma.soloAlCredito) ?? formas[0] ?? null;
}

export const CATEGORIA_SIN_CLASIFICAR = 'Otros';

/** Las categorías de venta que hay entre los productos, por nombre; «Otros» al final si hay productos sin ella. */
export function categoriasDe(productos: readonly ProductoDelMostrador[]): string[] {
  const nombres = new Set(productos.map((producto) => producto.categoriaDeVenta).filter((valor) => !!valor));
  const ordenadas = [...nombres].sort((a, b) => (a as string).localeCompare(b as string, 'es')) as string[];
  return productos.some((producto) => !producto.categoriaDeVenta)
    ? [...ordenadas, CATEGORIA_SIN_CLASIFICAR]
    : ordenadas;
}

export interface FiltroDeProductos {
  texto: string;
  categoria: string | null;
}

/** Los productos activos que cumplen la búsqueda (nombre o código) y la categoría, por nombre. */
export function productosDelMostrador(productos: readonly ProductoDelMostrador[], filtro: FiltroDeProductos) {
  const texto = normalizarTexto(filtro.texto.trim());
  const coincide = (producto: ProductoDelMostrador) => {
    const categoria = producto.categoriaDeVenta ?? CATEGORIA_SIN_CLASIFICAR;
    if (filtro.categoria && categoria !== filtro.categoria) return false;
    return !texto || normalizarTexto(`${producto.nombre} ${producto.codigo ?? ''}`).includes(texto);
  };
  return porNombre(productos.filter((producto) => producto.activo && coincide(producto)));
}

/** El producto activo cuyo código es exactamente el leído con la cámara o el lector. */
export function productoPorCodigo(productos: readonly ProductoDelMostrador[], codigo: string) {
  const buscado = codigo.trim().toLowerCase();
  return productos.find((producto) => producto.activo && producto.codigo?.toLowerCase() === buscado) ?? null;
}

const ACCIONES_QUE_SE_REPITEN = [
  'descuento',
  'exceder_limite',
  'cobro_directo_sobre_tope',
  'vender_lote_vencido',
] as const;

/** La autorización que ya no sirve (venció, se usó o cambió el monto) y hay que descartar y volver a pedir. */
export function autorizacionQueYaNoSirve(codigo: string | undefined, detalles?: unknown) {
  if (codigo !== 'autorizacion_invalida') return null;
  const accion = (detalles as { accion?: string } | null | undefined)?.accion;
  return ACCIONES_QUE_SE_REPITEN.find((conocida) => conocida === accion) ?? null;
}

/** La autorización que el servidor pide con este error, o `null` si el error es de otra cosa. */
export function autorizacionQuePide(
  codigo: string | undefined,
  cajaEsDirecta: boolean,
  detalles?: unknown,
): AccionAAutorizar | null {
  if (codigo === 'descuento_sin_permiso') return 'descuento';
  if (codigo === 'autorizacion_de_lote_vencido_requerida') return 'vender_lote_vencido';
  const autorizable = (detalles as { autorizable?: boolean } | null | undefined)?.autorizable === true;
  if (codigo === 'limite_de_credito_excedido' && autorizable) return 'exceder_limite';
  if (codigo === 'autorizacion_requerida' && cajaEsDirecta) return 'cobro_directo_sobre_tope';
  return null;
}

/** Los códigos con los que el servidor pide el motivo de control de la venta. */
export const esMotivoDeControlPedido = (codigo: string | undefined): boolean =>
  codigo === 'motivo_de_control_obligatorio';

export const MOTIVOS_DE_CONTROL = [
  { valor: 'contingencia', texto: 'Contingencia: no hay forma de facturar ahora' },
  { valor: 'pendiente_de_fel', texto: 'Pendiente de factura electrónica' },
  { valor: 'otro', texto: 'Otro motivo' },
] as const;

/** El motivo propio de un pedido; solo vale mientras no se entrega. */
export const MOTIVO_DE_PEDIDO = { valor: 'pedido_sin_entrega', texto: 'Pedido que se entrega después' } as const;

/** Lo que la pantalla de la caja dice sin turno: cómo abrirlo, o a quién pedírselo. */
export const queHacerSinTurno = (puedeAbrirlo: boolean): string =>
  puedeAbrirlo
    ? 'Abra el turno en «Turnos de caja», con su fondo inicial. Con el turno abierto podrá registrar movimientos, hacer arqueos y cerrarlo.'
    : 'Pida a quien lleva las cajas que abra el turno en «Turnos de caja». Con el turno abierto podrá registrar movimientos y hacer arqueos.';

/** Dónde se abre el turno: en «Turnos de caja», no en «Cajas». Sin permiso para abrirlo, a quién pedírselo. */
export const comoAbrirElTurno = (puedeAbrirlo: boolean): string =>
  puedeAbrirlo
    ? 'Abra el turno de la caja en «Turnos de caja», con su fondo inicial, y toque «Revisar de nuevo».'
    : 'Pida a quien lleva las cajas que abra el turno en «Turnos de caja» y toque «Revisar de nuevo».';
