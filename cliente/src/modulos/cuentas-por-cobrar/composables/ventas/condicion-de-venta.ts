/**
 * Contado, crédito, mixto y pedido en la ventana de cobro, sin Vue: qué se ofrece, qué pagos se piden y qué corregir.
 * Las reglas las aplica el servidor; esto solo evita enviar algo que ya se sabe incompleto.
 */
import type { CondicionDeVenta } from '../../servicios/ventas.api';

/** Lo que la empresa, el usuario, la forma y la caja permiten. */
export interface PermisosDeVenta {
  /** Crédito y cartera encendidos, permiso de fiar y una forma que lo admite. */
  puedeFiar: boolean;
  /** Nombre de la forma de venta, solo si lo único que impide fiar es que no admite crédito. */
  formaSinCredito?: string | null;
  cartera: boolean;
  esDirecta: boolean;
  /** Con la caja encendida, la venta directa solo fía sin recibir dinero: no tiene turno donde arquearlo (§24.3). */
  cajaEncendida: boolean;
  /** La empresa toma pedidos (`pedidos.habilitados`). */
  pedidos: boolean;
}

export interface EleccionDeCondicion {
  condicion: CondicionDeVenta;
  esPedido: boolean;
  /** Solo un pedido de contado: el cliente deja dinero hoy. */
  dejaAnticipo: boolean;
}

export const ELECCION_DE_CONTADO: EleccionDeCondicion = { condicion: 'contado', esPedido: false, dejaAnticipo: false };

export const NOMBRES_DE_CONDICION: Record<CondicionDeVenta, string> = {
  contado: 'Contado',
  credito: 'Crédito',
  mixto: 'Mixto (paga una parte)',
};

/** En la venta directa con la caja encendida no se recibe dinero. */
const sinDinero = ({ esDirecta, cajaEncendida }: PermisosDeVenta): boolean => esDirecta && cajaEncendida;

export function condicionesDisponibles(permisos: PermisosDeVenta): CondicionDeVenta[] {
  if (!permisos.puedeFiar) return ['contado'];
  return sinDinero(permisos) ? ['credito'] : ['contado', 'credito', 'mixto'];
}

/** Si un pedido de contado puede dejar anticipo. */
export const admiteAnticipo = (permisos: PermisosDeVenta): boolean => permisos.cartera && !sinDinero(permisos);

/** Si se puede tomar como pedido: donde no se recibe dinero, solo al crédito (sin anticipo). */
export const admitePedido = (permisos: PermisosDeVenta, condicion: CondicionDeVenta): boolean =>
  permisos.pedidos && (!sinDinero(permisos) || condicion === 'credito');

/** Si la ventana pide filas de pago. */
export function llevaPagos({ condicion, esPedido, dejaAnticipo }: EleccionDeCondicion): boolean {
  if (condicion === 'credito') return false;
  return condicion === 'mixto' || !esPedido || dejaAnticipo;
}

export interface CuentaDeLaVenta {
  eleccion: EleccionDeCondicion;
  total: number;
  pagado: number;
  conCliente: boolean;
  /** Hay un monto mal escrito: no se calcula lo que falta ni lo que se cobra. */
  porRevisar?: boolean;
}

/** Cuánto queda por cubrir hoy; solo una venta de contado que se entrega exige el total. */
export const exigeElTotal = ({ condicion, esPedido }: EleccionDeCondicion): boolean =>
  condicion === 'contado' && !esPedido;

function problemaDelPagoParcial({ eleccion, total, pagado }: CuentaDeLaVenta): string | null {
  if (eleccion.condicion === 'mixto') {
    if (pagado <= 0) return 'Escriba cuánto paga hoy.';
    return pagado < total ? null : 'En una venta mixta lo que paga hoy es menos que el total.';
  }
  if (!eleccion.dejaAnticipo || !eleccion.esPedido) return null;
  if (pagado <= 0) return 'Escriba el anticipo o quite esa opción.';
  return pagado <= total ? null : 'El anticipo no puede pasar del total.';
}

/** Si la venta toca la cartera del cliente, y por eso hay que saber quién es. */
export const necesitaCliente = ({ condicion, esPedido, dejaAnticipo }: EleccionDeCondicion): boolean =>
  condicion !== 'contado' || (esPedido && dejaAnticipo);

/** Qué corregir de la condición elegida; `null` si está completa. */
export function problemaDeLaCondicion(cuenta: CuentaDeLaVenta): string | null {
  if (necesitaCliente(cuenta.eleccion) && !cuenta.conCliente) return 'Al crédito o con anticipo, elija el cliente.';
  return problemaDelPagoParcial(cuenta);
}

/** Qué dice el botón que registra, con lo que se cobra hoy ya formateado. */
export function textoDelBoton(
  { esPedido, condicion }: EleccionDeCondicion,
  pagado: number,
  monto: string | null,
): string {
  if (esPedido) return pagado > 0 && monto ? `Registrar pedido y cobrar ${monto}` : 'Registrar pedido';
  if (condicion === 'credito') return 'Vender al crédito';
  return monto ? `Cobrar ${monto}` : 'Cobrar';
}

/** Qué va a pasar, en frases, con los montos ya formateados por `enMonto`. */
export function resumenDeLaCondicion(cuenta: CuentaDeLaVenta, enMonto: (centavos: number) => string): string[] {
  const { eleccion, total, pagado, porRevisar } = cuenta;
  const falta = Math.max(total - pagado, 0);
  const conCifras = (frases: string[]) => (porRevisar ? ['Hay cifras por revisar.'] : frases);
  if (eleccion.esPedido) {
    const despues = eleccion.condicion === 'contado' ? 'Al entregar se cobran' : 'Al entregar quedará debiendo';
    const deuda = falta > 0 ? [`${despues} ${enMonto(falta)}.`] : [];
    return ['Es un pedido: no sale del inventario hasta entregarlo.', ...conCifras(deuda)];
  }
  return eleccion.condicion === 'contado' ? [] : conCifras([`El cliente quedará debiendo ${enMonto(falta)}.`]);
}
