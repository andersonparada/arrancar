import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { ProteccionDeMaternidad } from '../../servicios/proteccion-de-maternidad.api';

export interface DetalleDeProteccion {
  etiqueta: string;
  valor: string;
}

export type EstadoDeProteccion = { texto: string; tono: 'campo' | 'tierra' | 'rojo' };

/** Cómo está el registro, dicho con lo que trae el servidor (sin calcular reglas de la ley en la pantalla). */
export function estadoDeProteccion(registro: ProteccionDeMaternidad): EstadoDeProteccion {
  if (registro.anuladaEn) return { texto: 'Anulado', tono: 'rojo' };
  if (registro.fechaFinDeProteccion) {
    return { texto: `Cerrado el ${formatearFecha(registro.fechaFinDeProteccion)}`, tono: 'tierra' };
  }
  if (registro.protegidaHasta)
    return { texto: `Protege hasta el ${formatearFecha(registro.protegidaHasta)}`, tono: 'campo' };
  return { texto: 'Abierto', tono: 'campo' };
}

const fechaOGuion = (fecha: string | null): string => (fecha ? formatearFecha(fecha) : formatearTexto(null));

/** Las fechas del registro y, si la hay, la autorización judicial. */
export function detallesDeProteccion(registro: ProteccionDeMaternidad): DetalleDeProteccion[] {
  const detalles = [
    { etiqueta: 'Aviso a la empresa', valor: fechaOGuion(registro.fechaDeAviso) },
    { etiqueta: 'Certificación médica presentada', valor: fechaOGuion(registro.fechaDeCertificacion) },
    { etiqueta: 'Parto probable', valor: fechaOGuion(registro.fechaProbableDeParto) },
    { etiqueta: 'Parto real', valor: fechaOGuion(registro.fechaRealDeParto) },
    { etiqueta: 'Fin de la lactancia', valor: fechaOGuion(registro.fechaFinDeLactancia) },
  ];
  const autorizacion = registro.autorizacion;
  if (!autorizacion) return detalles;
  return [
    ...detalles,
    { etiqueta: 'Autorización judicial', valor: `${autorizacion.juzgado}, expediente ${autorizacion.expediente}` },
    { etiqueta: 'Fecha en que quedó firme la autorización', valor: fechaOGuion(autorizacion.fechaDeAutorizacion) },
  ];
}

/** Qué botones lleva cada registro: uno anulado no se toca y uno ya cerrado no se cierra otra vez. */
export function accionesDeProteccion(registro: ProteccionDeMaternidad) {
  const activo = registro.anuladaEn === null;
  return {
    corregir: activo,
    anular: activo,
    cerrar: activo && registro.fechaFinDeProteccion === null,
    autorizar: activo,
  };
}
