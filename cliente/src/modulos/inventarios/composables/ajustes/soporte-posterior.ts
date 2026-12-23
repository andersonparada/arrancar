import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { esCausaExceptuada } from './textos-de-ajuste';

/** El acta o la denuncia que llega después de aprobar un faltante; las reglas las valida el servidor. */
export interface EdicionDeSoporte {
  linea: LineaDeAjuste | null;
  numero: string;
  fecha: string;
  archivo: File | null;
}

export const LARGO_DEL_NUMERO = 60;

export const AVISO_DE_SOPORTE_TARDIO = 'Un acta hecha después puede no servir para el ISR. Consulte a su contador.';
export const AVISO_DE_SOPORTE_CORREGIBLE =
  'Si se equivoca, podrá corregirlo con un motivo; lo anterior se conserva. Si son varios documentos, únalos en un solo PDF.';
const AVISO_DE_MARCA_EXCEPTUADA =
  'Completar el soporte no quita la marca «Requiere factura». Por su causa, el faltante podría no llevar IVA: consulte a su contador; si no debe facturarse, responda «No se factura».';
const AVISO_DE_MARCA_POR_LA_CAUSA = 'El soporte no cambia el IVA: por su causa, este faltante se factura igual.';

/** Qué pasa con la marca «Requiere factura» de la línea al completar su soporte; `null` si no está marcada. */
export function avisoDeLaMarca({ requiereFactura, causa }: Pick<LineaDeAjuste, 'requiereFactura' | 'causa'>) {
  if (!requiereFactura) return null;
  return esCausaExceptuada(causa) ? AVISO_DE_MARCA_EXCEPTUADA : AVISO_DE_MARCA_POR_LA_CAUSA;
}

export const soporteVacio = (): EdicionDeSoporte => ({ linea: null, numero: '', fecha: '', archivo: null });

export const soporteDeLaLinea = (linea: LineaDeAjuste): EdicionDeSoporte => ({
  linea,
  numero: linea.soporteNumero ?? '',
  fecha: linea.soporteFecha ?? '',
  archivo: null,
});

/** Un faltante que se aprobó sin soporte: lo dicen el estado y `conSoporte`, ambos del servidor. */
export const admiteCompletarSoporte = (
  ajuste: Pick<Ajuste, 'estado'>,
  linea: Pick<LineaDeAjuste, 'conSoporte'>,
): boolean => ajuste.estado === 'aprobado' && linea.conSoporte === false;

/** El archivo que la línea ya tenga sirve: entonces basta con el número. */
export function erroresDeSoporte({ linea, numero, archivo }: EdicionDeSoporte): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!numero.trim()) errores.soporteNumero = 'Escriba el número del acta o de la denuncia.';
  if (!archivo && !linea?.tieneArchivo) errores.archivo = 'Elija el archivo del acta o de la denuncia (PDF o foto).';
  return errores;
}
