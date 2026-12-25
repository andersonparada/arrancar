import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  DESDE_LO_GUARDADO,
  MODULO_DEL_DINERO_GUARDADO,
  PERMISO_DE_PAGAR_EN_EFECTIVO,
  PERMISO_DE_SACAR_LO_GUARDADO,
} from '../../textos-de-lo-guardado';
import type { SolicitudConLoGuardado } from '../../servicios/tipos-de-pagos';
import { textoDeCentavos } from '../dinero';
import {
  claveDeProveedor,
  erroresDelProveedor,
  repartirErroresDelReparto,
  separarBloqueos,
} from './errores-del-reparto';
import {
  lineasDelProveedor,
  solicitudDelReparto,
  totalDelProveedor,
  type ProveedorDelReparto,
} from './reparto-de-efectivo';

type Errores = Record<string, string>;

export const MAXIMO_DEL_MOTIVO_DE_LO_GUARDADO = 300;

export interface SesionParaLoGuardado {
  puede: (permiso: string) => boolean;
  moduloActivo: (clave: string) => boolean;
}

/** Hace falta pagar en efectivo y registrar lo que sale del dinero guardado, con su módulo activo. */
export const puedePagarConLoGuardado = ({ puede, moduloActivo }: SesionParaLoGuardado): boolean =>
  moduloActivo(MODULO_DEL_DINERO_GUARDADO) &&
  puede(PERMISO_DE_PAGAR_EN_EFECTIVO) &&
  puede(PERMISO_DE_SACAR_LO_GUARDADO);

export const pideMotivoLaFecha = (fecha: string, hoy: string): boolean => fecha !== '' && fecha < hoy;

/** Lo que hay que corregir antes de enviar; el saldo, el último conteo y el mes cerrado los revisa el servidor. */
export function erroresConLoGuardado(proveedor: ProveedorDelReparto, motivo: string, hoy: string): Errores {
  const errores = erroresDelProveedor(proveedor, hoy);
  const sinMonto = claveDeProveedor(proveedor.proveedorId, 'sinMonto');
  if (errores[sinMonto]) errores[sinMonto] = 'Escriba el monto de al menos un documento.';
  if (pideMotivoLaFecha(proveedor.edicion.fecha, hoy) && !motivo.trim()) {
    errores.motivo = 'Con una fecha anterior a hoy, escriba qué día salió el dinero y por qué.';
  }
  return errores;
}

/** El pago tal como lo recibe el servidor: el mismo de un reparto, sin diferencias de centavos y con su clave. */
export function solicitudConLoGuardado(
  proveedor: ProveedorDelReparto,
  motivo: string,
  clave: string,
): SolicitudConLoGuardado {
  const { diferencias: _, ...pago } = solicitudDelReparto([proveedor]).pagos[0]!;
  return { ...pago, motivo: textoONulo(motivo), claveDeIdempotencia: clave };
}

/** Lo que va a pasar al confirmar: a quién, cuánto, con qué fecha y de dónde sale. */
export function resumenConLoGuardado(proveedor: ProveedorDelReparto): string {
  const documentos = lineasDelProveedor(proveedor).length;
  const monto = formatearMonto(textoDeCentavos(totalDelProveedor(proveedor)));
  return [
    `Se pagarán ${monto} a ${proveedor.nombre} (${documentos} ${documentos === 1 ? 'documento' : 'documentos'}) con fecha ${formatearFecha(proveedor.edicion.fecha)}.`,
    `${DESDE_LO_GUARDADO} sale ese mismo monto. Se hace el pago y su recibo para firmar.`,
    'Si no alcanza, no se guarda nada.',
  ].join('\n');
}

/**
 * Lleva los errores del servidor a su documento o su campo; un bloqueo de bancarización se queda en el proveedor y, con
 * permiso, pide el motivo. Devuelve los errores por campo.
 */
export function erroresDelServidorConLoGuardado(
  errores: Errores,
  proveedor: ProveedorDelReparto,
  puedeSinBancarizar: boolean,
): Errores {
  const { motivo, ...delPago } = errores;
  const conIndice = Object.fromEntries(
    Object.entries(delPago).map(([campo, mensaje]) => [`pagos.0.${campo}`, mensaje]),
  );
  const repartidos = repartirErroresDelReparto(conIndice, [proveedor]);
  const { errores: restantes, bloqueos } = separarBloqueos(repartidos, [proveedor]);
  const bloqueo = bloqueos[proveedor.proveedorId];
  if (bloqueo) Object.assign(proveedor, { bloqueo, pedirMotivo: puedeSinBancarizar, abierto: true });
  return motivo ? { ...restantes, motivo } : restantes;
}
