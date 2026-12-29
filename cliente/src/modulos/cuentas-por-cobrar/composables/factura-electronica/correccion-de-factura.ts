/** El formulario para corregir una factura rechazada o emitirla con la fecha de hoy. Sin Vue. */
import type { ClaseDeReceptor, CorreccionDeFactura, ReceptorDeFactura } from '../../servicios/factura-electronica.api';

export const AVISO_DE_OTRO_MES =
  'Si hoy es de un mes distinto al de la venta, en el Libro queda en el mes de la factura, pero el IVA de los bienes pudo nacer en el de la venta: consúltelo con su contador.';

export interface CamposDeCorreccion {
  clase: ClaseDeReceptor;
  identificacion: string;
  nombre: string;
}

export const camposDelReceptor = ({ clase, identificacion, nombre }: ReceptorDeFactura): CamposDeCorreccion => ({
  clase,
  identificacion: clase === 'cf' ? '' : identificacion,
  nombre,
});

export function erroresDeLaCorreccion({ clase, identificacion, nombre }: CamposDeCorreccion): Record<string, string> {
  if (clase === 'cf') return {};
  const errores: Record<string, string> = {};
  if (!identificacion.trim()) errores.identificacion = `Escriba el ${clase.toUpperCase()}.`;
  if (!nombre.trim()) errores.nombre = 'Escriba el nombre de quien recibe la factura.';
  return errores;
}

/** Sin `campos` no cambia a nombre de quién sale: solo se vuelve a pedir, con la fecha de hoy. */
export function correccionPedida(campos: CamposDeCorreccion | null, conFechaDeHoy: boolean): CorreccionDeFactura {
  if (!campos) return { conFechaDeHoy };
  const { clase, identificacion, nombre } = campos;
  return {
    receptor: {
      clase,
      identificacion: clase === 'cf' ? null : identificacion.trim(),
      nombre: nombre.trim() || null,
    },
    conFechaDeHoy,
  };
}
