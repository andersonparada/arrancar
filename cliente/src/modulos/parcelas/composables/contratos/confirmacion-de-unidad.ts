import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

type Confirmar = (opciones: { titulo: string; mensaje: string; textoConfirmar: string }) => Promise<boolean>;

/**
 * Guarda y, si el servidor pide confirmar que la unidad escrita de otro modo es la misma de la renta ya anotada, lo
 * pregunta y vuelve a guardar con la confirmación. Si la persona no confirma, el error sigue su curso.
 */
export async function guardarConfirmandoLaUnidad<T>(
  guardar: (extra: { confirmarMismaUnidad?: boolean }) => Promise<T>,
  confirmar: Confirmar,
): Promise<T> {
  try {
    return await guardar({});
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.codigo !== 'unidad_de_renta_por_confirmar') throw error;
    const misma = await confirmar({
      titulo: '¿Es la misma unidad?',
      mensaje: error.message,
      textoConfirmar: 'Sí, es la misma',
    });
    if (!misma) throw error;
    return guardar({ confirmarMismaUnidad: true });
  }
}
