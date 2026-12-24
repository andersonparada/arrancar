import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import { problemaDelDocumento, type ReglasDeDocumento } from '@/modulos/core/utilidades/documentos';
import type { Baja, CausaDeBaja, TipoDeActa } from '../../servicios/bajas.api';
import { CAUSAS_DE_BAJA } from './edicion-de-baja';

const MB = 1024 * 1024;

/** El acta y la denuncia: PDF o foto (sin HEIC: el celular debe guardarla como JPEG). */
export const PDF_O_FOTO: ReglasDeDocumento = {
  tipos: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  topes: { 'application/pdf': 10 * MB },
  porOmision: 15 * MB,
  mensajeDeTipo: 'Solo se aceptan PDF o fotos JPEG, PNG o WebP. Si es una foto HEIC, tómela o compártala como JPEG.',
};
export const ACEPTAR_PDF_O_FOTO = PDF_O_FOTO.tipos.join(',');

export const TIPOS_DE_ACTA: Record<TipoDeActa, string> = {
  administrativa: 'Administrativa (de la empresa, firmada por quien autoriza)',
  notarial: 'Notarial (ante notario)',
};

/** Cómo corregir el archivo elegido, o `null` si sirve. */
export const problemaDelArchivoDeBaja = (archivo: Pick<File, 'type' | 'size' | 'name'>): string | null =>
  problemaDelDocumento(archivo, PDF_O_FOTO);

/** `2026-0001`: el número del acta como se imprime. */
export const numeroDelActa = (anio: number, numero: number): string =>
  anioConNumero(anio, String(numero).padStart(4, '0'));

export const tituloDelActa = (causa: CausaDeBaja): string => (causa === 'venta' ? 'Acta de venta' : 'Acta de baja');

export const nombreDeLaCausa = (causa: CausaDeBaja): string => CAUSAS_DE_BAJA[causa];

/** El selector del tipo de acta, ordenado por nombre. */
export const opcionesDeTipoDeActa = (): { valor: TipoDeActa; texto: string }[] =>
  (Object.entries(TIPOS_DE_ACTA) as [TipoDeActa, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Se pueden subir documentos mientras la baja esté vigente: una anulada solo conserva los que tenía. */
export const admiteDocumentos = (baja: Pick<Baja, 'estado'>): boolean => baja.estado === 'vigente';

/** La denuncia se ofrece en robo y extravío, y siempre que ya haya número o archivo. */
export const ofreceDenuncia = (baja: Pick<Baja, 'causa' | 'numeroDeDenuncia' | 'tieneDenuncia'>): boolean =>
  baja.causa === 'robo' || baja.causa === 'extravio' || baja.numeroDeDenuncia !== null || baja.tieneDenuncia;

/** Lo que se avisa al subir: dice cuál documento y si reemplaza a otro. */
export const avisoDeSubida = (documento: 'acta' | 'denuncia', reemplaza: boolean): string => {
  const nombre = documento === 'acta' ? 'El acta firmada' : 'La denuncia';
  return `${nombre} ${reemplaza ? 'se reemplazó' : 'se adjuntó'}.`;
};

/** Lo que pasará al anular, para la ventana de motivo. */
export const mensajeDeAnulacionDeBaja = (baja: Pick<Baja, 'numero' | 'anioDeNumero' | 'acto' | 'activo'>): string =>
  `Se anula el ${tituloDelActa(baja.acto.causa).toLowerCase()} ${numeroDelActa(baja.anioDeNumero, baja.numero)} de ` +
  `${baja.activo.codigo}: el activo vuelve a estar en uso y a depreciarse, junto con los componentes que se dieron de ` +
  'baja con él. Solo se puede si el mes de la baja sigue abierto. El acta anulada queda con su motivo.';

/** Lo que se le dice a quien sube un documento cuando el servidor lo rechaza o falla la conexión. */
export const mensajeDeErrorDeSubida = (causa: unknown): string =>
  causa instanceof Error && causa.message ? causa.message : 'No se pudo subir el archivo. Intente de nuevo.';
