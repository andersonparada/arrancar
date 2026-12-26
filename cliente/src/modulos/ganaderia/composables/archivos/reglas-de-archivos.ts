import { PDF_O_FOTO, type ReglasDeDocumento } from '@/modulos/core/utilidades/documentos';

/** La imagen del fierro es solo una foto o un dibujo; el documento del registro y los papeles admiten además PDF. */
export const SOLO_FOTO: ReglasDeDocumento = {
  ...PDF_O_FOTO,
  tipos: PDF_O_FOTO.tipos.filter((tipo) => tipo.startsWith('image/')),
  mensajeDeTipo: 'La imagen del fierro debe ser una foto JPEG, PNG o WebP. Si es HEIC, tómela o compártala como JPEG.',
};

export const ACEPTAR_FOTO = SOLO_FOTO.tipos.join(',');
