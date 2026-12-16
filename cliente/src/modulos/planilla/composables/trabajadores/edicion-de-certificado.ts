import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import type { Relacion } from '../../servicios/trabajadores.api';

/** Lo más que cabe en «eficiencia» y «conducta» del certificado (lo mismo que acepta el servidor). */
export const MAXIMO_DE_TEXTO_DEL_CERTIFICADO = 300;

/** La ventana del certificado de trabajo: qué pide el trabajador que conste además de lo obligatorio. */
export interface EdicionDeCertificado {
  abierta: boolean;
  relacionId: string;
  /** Todo vacío por omisión: el certificado lleva solo lo que manda la ley (CT art. 87). */
  eficiencia: string;
  conducta: string;
  causa: boolean;
}

export const certificadoCerrado = (): EdicionDeCertificado => ({
  abierta: false,
  relacionId: '',
  eficiencia: '',
  conducta: '',
  causa: false,
});

/** La ventana recién abierta para una relación: sin eficiencia, sin conducta y sin causa. */
export const certificadoAbierto = (relacionId: string): EdicionDeCertificado => ({
  ...certificadoCerrado(),
  abierta: true,
  relacionId,
});

/** El certificado solo se da al terminar la relación: con la relación vigente no hay botón. */
export const relacionConCertificado = (relacion: Pick<Relacion, 'fechaDeFin'>): boolean => relacion.fechaDeFin !== null;

/** Lo que se manda: solo los apartados que la persona llenó o marcó; lo vacío no viaja. */
export function consultaDelCertificado(edicion: EdicionDeCertificado): Consulta {
  const eficiencia = edicion.eficiencia.trim();
  const conducta = edicion.conducta.trim();
  return {
    ...(eficiencia ? { eficiencia } : {}),
    ...(conducta ? { conducta } : {}),
    ...(edicion.causa ? { causa: true } : {}),
  };
}

/** Lo que falta o sobra antes de imprimir, por campo. */
export function problemasDelCertificado(edicion: EdicionDeCertificado): Record<string, string> {
  const problemas: Record<string, string> = {};
  const demasiado = `Máximo ${MAXIMO_DE_TEXTO_DEL_CERTIFICADO} letras: acórtelo.`;
  if (edicion.eficiencia.trim().length > MAXIMO_DE_TEXTO_DEL_CERTIFICADO) problemas.eficiencia = demasiado;
  if (edicion.conducta.trim().length > MAXIMO_DE_TEXTO_DEL_CERTIFICADO) problemas.conducta = demasiado;
  return problemas;
}
