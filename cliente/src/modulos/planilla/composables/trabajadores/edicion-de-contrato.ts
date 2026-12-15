import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Condicion, PapelesDelContrato, Relacion } from '../../servicios/trabajadores.api';

/** La ventana «Corregir la antigüedad»: la fecha nueva y el motivo, que queda en la auditoría. */
export interface EdicionDeAntiguedad {
  abierta: boolean;
  relacionId: string;
  antiguedadDesde: string;
  motivo: string;
}

export const antiguedadCerrada = (): EdicionDeAntiguedad => ({
  abierta: false,
  relacionId: '',
  antiguedadDesde: '',
  motivo: '',
});

export const antiguedadAbierta = (relacion: Relacion): EdicionDeAntiguedad => ({
  abierta: true,
  relacionId: relacion.id,
  antiguedadDesde: relacion.antiguedadDesde,
  motivo: '',
});

export const datosDeAntiguedad = (edicion: EdicionDeAntiguedad): { antiguedadDesde: string; motivo: string } => ({
  antiguedadDesde: edicion.antiguedadDesde,
  motivo: edicion.motivo.trim(),
});

/** Qué papel se anota: el envío del contrato escrito, la constancia del verbal o el envío de una modificación. */
export type ClaseDePapel = 'envio' | 'constancia' | 'condicion';

/** La ventana de un papel del contrato: una sola fecha; vacía, se borra el registro. */
export interface EdicionDePapel {
  abierta: boolean;
  clase: ClaseDePapel;
  /** La relación (envío y constancia) o la condición (modificación). */
  id: string;
  fecha: string;
}

export const papelCerrado = (): EdicionDePapel => ({ abierta: false, clase: 'envio', id: '', fecha: '' });

/** Abre la ventana del papel que corresponde al contrato: el escrito se envía a la DGT; el verbal lleva constancia. */
export const papelDeLaRelacion = (relacion: Relacion): EdicionDePapel =>
  relacion.contratoEscrito
    ? { abierta: true, clase: 'envio', id: relacion.id, fecha: textoDeEdicion(relacion.fechaDeEnvioADgt) }
    : {
        abierta: true,
        clase: 'constancia',
        id: relacion.id,
        fecha: textoDeEdicion(relacion.constanciaVerbalEntregadaEn),
      };

export const papelDeLaCondicion = (condicion: Condicion): EdicionDePapel => ({
  abierta: true,
  clase: 'condicion',
  id: condicion.id,
  fecha: textoDeEdicion(condicion.fechaDeEnvioADgt),
});

/** Los papeles de la relación: la fecha va a su lugar y el otro papel queda vacío (un contrato es escrito o verbal). */
export function datosDePapeles(edicion: EdicionDePapel): PapelesDelContrato {
  const fecha = textoONulo(edicion.fecha);
  return {
    fechaDeEnvioADgt: edicion.clase !== 'constancia' ? fecha : null,
    constanciaVerbalEntregadaEn: edicion.clase === 'constancia' ? fecha : null,
  };
}

/** Los textos de cada papel: título, etiqueta del campo y explicación. */
export const TEXTOS_DE_PAPEL: Record<ClaseDePapel, { titulo: string; etiqueta: string; ayuda: string }> = {
  envio: {
    titulo: 'Envío del contrato a la DGT',
    etiqueta: 'Fecha en que se envió a la DGT',
    ayuda:
      'El contrato escrito se envía a la Dirección General de Trabajo (Código de Trabajo, art. 28). Déjela vacía para borrar el registro.',
  },
  constancia: {
    titulo: 'Constancia del contrato verbal',
    etiqueta: 'Fecha en que se entregó la constancia',
    ayuda:
      'En el contrato verbal el patrono entrega a la persona una constancia (art. 27). Déjela vacía para borrar el registro.',
  },
  condicion: {
    titulo: 'Envío de la modificación a la DGT',
    etiqueta: 'Fecha en que se envió a la DGT',
    ayuda:
      'Una modificación del contrato escrito también se envía a la DGT. No puede ser anterior a la fecha desde la que rige la condición.',
  },
};
