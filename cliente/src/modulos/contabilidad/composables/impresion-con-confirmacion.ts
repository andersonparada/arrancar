import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

const PIDE_CONFIRMAR = 'confirme_diario_antes_del_cierre';

/**
 * Pide la impresión y, si el servidor solo la hace con confirmación expresa (el cierre anterior sin hacer o sin imprimir),
 * pregunta con su mensaje y la vuelve a pedir confirmada. `null` si quien imprime dice que no.
 */
export async function imprimirConfirmando<T>(
  pedir: (confirmado: boolean) => Promise<T>,
  confirmar: (mensaje: string) => Promise<boolean>,
): Promise<T | null> {
  try {
    return await pedir(false);
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.codigo !== PIDE_CONFIRMAR) throw error;
    return (await confirmar(error.message)) ? pedir(true) : null;
  }
}
