import type { EstadoDePlantacion } from '../../servicios/plantaciones.api';

/** Lo que se puede hacer con una plantación para llevarla de la formación a la producción y a su fin. */
export type AccionDePlantacion = 'iniciar' | 'anular_inicio' | 'retirar';

/** Lo que se escribe en la ventana de la acción; el texto es el motivo o la causa. */
export interface EdicionDeAccionDePlantacion {
  abierta: boolean;
  accion: AccionDePlantacion;
  fecha: string;
  texto: string;
}

/** Cómo se presenta cada acción: títulos, lo que pasa, y si pide fecha y un texto. */
export interface TextosDeAccionDePlantacion {
  titulo: string;
  boton: string;
  resumen: string;
  /** Lo que se pide escribir; vacío si la acción no pide texto. */
  etiquetaDelTexto: string;
  ayudaDelTexto: string;
  pideFecha: boolean;
  etiquetaDeFecha: string;
  peligro: boolean;
}

export const TEXTOS_DE_ACCION: Record<AccionDePlantacion, TextosDeAccionDePlantacion> = {
  iniciar: {
    titulo: 'Pasar a producción',
    boton: 'Pasar a producción',
    resumen:
      'El costo acumulado de la formación se entrega a Activos fijos como un activo que se deprecia, y el ciclo de formación se cierra. Si hay labores, aplicaciones o cosechas de la formación con fecha posterior, no se puede.',
    etiquetaDelTexto: '',
    ayudaDelTexto: '',
    pideFecha: true,
    etiquetaDeFecha: 'Desde cuándo da producción comercial',
    peligro: false,
  },
  anular_inicio: {
    titulo: 'Anular el inicio de producción',
    boton: 'Anular el inicio',
    resumen:
      'La plantación vuelve a estar en formación y se deshace el activo que se creó en Activos fijos. No se puede si ya tiene campañas sin anular ni si el activo ya tiene depreciaciones usadas.',
    etiquetaDelTexto: 'Motivo',
    ayudaDelTexto: 'Por ejemplo: «Se pasó antes de tiempo» o «Fecha equivocada».',
    pideFecha: false,
    etiquetaDeFecha: '',
    peligro: true,
  },
  retirar: {
    titulo: 'Retirar la plantación',
    boton: 'Retirar plantación',
    resumen:
      'La plantación sale de producción y su activo se da de baja en Activos fijos. No se puede si tiene campañas abiertas: ciérrelas primero.',
    etiquetaDelTexto: 'Causa del retiro',
    ayudaDelTexto: 'Por ejemplo: «Renovación», «Zoca» o «Plaga».',
    pideFecha: true,
    etiquetaDeFecha: 'Fecha del retiro',
    peligro: true,
  },
};

/**
 * Las acciones que el servidor puede aceptar según el estado de la plantación (el servidor decide al enviarlas). Si su
 * activo ya existía al empezar (`ligada`), su baja se hace en Activos fijos y aquí no se ofrece nada de producción.
 */
export function accionesPosibles(estado: EstadoDePlantacion, ligada = false): AccionDePlantacion[] {
  if (estado === 'en_formacion') return ['iniciar'];
  if (estado === 'en_produccion' && !ligada) return ['anular_inicio', 'retirar'];
  return [];
}

/** El permiso que exige cada acción. */
export const permisoDeAccion = (accion: AccionDePlantacion): string =>
  accion === 'retirar' ? 'cultivos.plantaciones.retirar' : 'cultivos.plantaciones.iniciar-produccion';

/** Lo que falta antes de enviar, dicho como se corrige; `null` si se puede. */
export function faltaParaLaAccion(edicion: EdicionDeAccionDePlantacion): string | null {
  const textos = TEXTOS_DE_ACCION[edicion.accion];
  if (textos.pideFecha && !edicion.fecha) return 'Elija la fecha.';
  if (textos.etiquetaDelTexto && !edicion.texto.trim()) return `Escriba: ${textos.etiquetaDelTexto.toLowerCase()}.`;
  return null;
}
