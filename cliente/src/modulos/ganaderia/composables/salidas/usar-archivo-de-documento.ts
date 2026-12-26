import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import {
  apiDocumentosDeRespaldo,
  type DocumentoDeRespaldo,
  type DuenoDeDocumento,
} from '../../servicios/documentos-de-respaldo.api';

/** De quién es el papel cuyo archivo se envía; `papelNuevo` es su nombre si se acaba de agregar. */
export interface EnvioDeArchivo {
  duenoId: string;
  papelNuevo?: string;
}

/** Desde dónde se sube después la foto de un papel que quedó sin ella. */
const DONDE_SUBIRLA: Record<DuenoDeDocumento, string> = {
  baja: 'su ficha',
  compra: 'su ficha',
  venta: 'su ficha',
  traslado: '«Papeles», en la lista de traslados',
};

/** Envía el archivo; si era de un papel recién agregado y falla, dice que el papel sí quedó y cómo completarlo. */
function crearEnvio(dueno: DuenoDeDocumento, envios: Map<string, EnvioDeArchivo>) {
  return async (documentoId: string, archivo: File): Promise<void> => {
    const { duenoId, papelNuevo } = envios.get(documentoId)!;
    try {
      await apiDocumentosDeRespaldo.subirArchivo(dueno, { id: duenoId, documentoId }, archivo);
    } catch (causa) {
      if (!papelNuevo) throw causa;
      const motivo = causa instanceof Error ? ` ${causa.message}` : '';
      const aviso = `El papel «${papelNuevo}» quedó guardado sin su foto; súbala desde ${DONDE_SUBIRLA[dueno]}.${motivo}`;
      throw new Error(aviso, { cause: causa });
    }
  };
}

/**
 * Subir o reemplazar el archivo de un papel; `enCurso` es el id del papel que se está enviando. Los archivos van en
 * fila, uno a la vez: el que se elige mientras otro viaja espera su turno en vez de perderse, y cada uno conserva el
 * dueño que tenía al elegirlo aunque la pantalla ya muestre otro.
 */
export function usarArchivoDeDocumento(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  const envios = new Map<string, EnvioDeArchivo>();
  const subida = usarSubidaDeDocumento(crearEnvio(dueno, envios), recargar, 'Archivo guardado.');
  let fila = Promise.resolve();

  function subirArchivo(documentoId: string, archivo: File, envio: EnvioDeArchivo = { duenoId: id() }): Promise<void> {
    fila = fila.then(() => {
      envios.set(documentoId, envio);
      return subida.subir(documentoId, archivo);
    });
    return fila;
  }

  return {
    enCurso: subida.enCurso,
    subirArchivo,
    direccion: (documento: DocumentoDeRespaldo) => apiDocumentosDeRespaldo.direccionDelArchivo(dueno, id(), documento),
  };
}
