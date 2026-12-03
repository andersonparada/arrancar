import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDocumentos, type FichaDeDocumento } from '../../servicios/documentos.api';
import { REFLEJAR_ANULACION } from '../../textos-de-documentos';

/** Pide confirmación y refleja en el libro la anulación que la SAT ya hizo; `alReflejar` recibe la ficha anulada. */
export function usarReflejoDeAnulacion(alReflejar: (ficha: FichaDeDocumento) => void) {
  const { enviando, enviar } = usarFormulario();

  async function reflejar(ficha: FichaDeDocumento): Promise<void> {
    const avisos = usarAvisos();
    const confirmado = await avisos.confirmar({
      titulo: REFLEJAR_ANULACION.titulo,
      mensaje: REFLEJAR_ANULACION.mensaje,
      textoConfirmar: REFLEJAR_ANULACION.boton,
      peligroso: true,
    });
    if (!confirmado) return;
    await enviar(async () => {
      const respuesta = await apiDocumentos.reflejarAnulacionSat(ficha.id);
      alReflejar(respuesta.documento);
      avisos.exito(REFLEJAR_ANULACION.exito);
      respuesta.avisos.forEach((aviso) => avisos.info(aviso));
    });
  }

  return { reflejar, enviando };
}
