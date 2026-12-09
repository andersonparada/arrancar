import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DatosDeContrasena, DocumentoPorCobrar } from '../servicios/tipos';

/** Lo que se escribe en la ventana de la contraseña del cliente. */
export interface EdicionDeContrasena {
  abierta: boolean;
  numero: string;
  fecha: string;
  fechaProbableDePago: string;
}

export const edicionDeContrasenaVacia = (hoy: string): EdicionDeContrasena => ({
  abierta: false,
  numero: '',
  fecha: hoy,
  fechaProbableDePago: '',
});

/** La fecha de hoy como `AAAA-MM-DD`, en la zona del usuario. */
export function fechaDeHoy(ahora: Date = new Date()): string {
  const dos = (numero: number) => String(numero).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

/** El error del vencimiento nuevo o `null` si está bien; el servidor revisa lo demás. */
export function errorDelVencimiento(vencimiento: string, fechaEmision: string): string | null {
  if (!vencimiento) return 'Escriba la fecha de vencimiento.';
  return vencimiento < fechaEmision
    ? `No puede ser anterior a la fecha de emisión (${formatearFecha(fechaEmision)}).`
    : null;
}

/** Los errores de la contraseña por campo, para corregir antes de enviar; el servidor revisa contra la emisión. */
export function erroresDeContrasena(
  edicion: EdicionDeContrasena,
  documentos: readonly Pick<DocumentoPorCobrar, 'fechaEmision'>[],
): Record<string, string> {
  const errores: Record<string, string> = {};
  const numero = edicion.numero.trim();
  if (!numero) errores.numero = 'Escriba el número de la contraseña que le dio el cliente.';
  else if (numero.length > 60) errores.numero = 'El número de la contraseña puede tener hasta 60 caracteres.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la contraseña.';
  else if (documentos.some(({ fechaEmision }) => edicion.fecha < fechaEmision)) {
    errores.fecha = 'La fecha de la contraseña no puede ser anterior a la emisión de la factura.';
  }
  if (edicion.fechaProbableDePago && edicion.fecha && edicion.fechaProbableDePago < edicion.fecha) {
    errores.fechaProbableDePago = 'La fecha probable de pago no puede ser anterior a la de la contraseña.';
  }
  return errores;
}

/** El cuerpo de la petición; la fecha probable de pago vacía es «no la dijo». */
export function datosDeContrasena(ids: readonly string[], edicion: EdicionDeContrasena): DatosDeContrasena {
  return {
    documentoIds: [...ids],
    numero: edicion.numero.trim(),
    fecha: edicion.fecha,
    fechaProbableDePago: edicion.fechaProbableDePago || null,
  };
}

/** Lo que va a pasar al anotar la contraseña, para leerlo antes de guardar. */
export function resumenDeContrasena(documentos: readonly DocumentoPorCobrar[]): string {
  if (documentos.length === 0) return '';
  const cliente = documentos[0]!.clienteNombre;
  const conContrasena = documentos.filter(({ contrasenaDelCliente }) => contrasenaDelCliente).length;
  const base =
    documentos.length === 1
      ? `Se anotará la contraseña en 1 factura de ${cliente}.`
      : `Se anotará la misma contraseña en ${documentos.length} facturas de ${cliente}.`;
  return conContrasena > 0
    ? `${base} ${conContrasena === 1 ? 'Una ya tenía contraseña' : `${conContrasena} ya tenían contraseña`}: se reemplaza y queda en la auditoría.`
    : base;
}
