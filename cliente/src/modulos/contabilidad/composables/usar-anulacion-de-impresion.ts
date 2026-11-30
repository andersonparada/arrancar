import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiImpresiones, type Impresion } from '../servicios/impresiones.api';
import { textoDeFolios } from './edicion-de-impresion';
import type { usarDescargasDeImpresion } from './usar-descargas-de-impresion';

type Descargar = ReturnType<typeof usarDescargasDeImpresion>['descargar'];

/** Anular una impresión (hoja dañada): pide el motivo, anula y baja la constancia para guardarla con el libro. */
export function usarAnulacionDeImpresion(recargar: () => Promise<void>, descargar: Descargar) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const porAnular = ref<Impresion | null>(null);

  function pedir(impresion: Impresion): void {
    errores.value = {};
    porAnular.value = impresion;
  }

  async function anular(motivo: string): Promise<void> {
    const impresion = porAnular.value;
    if (!impresion || !(await enviar(() => apiImpresiones.anular(impresion.id, motivo)))) return;
    porAnular.value = null;
    avisos.exito(
      `Se anuló la impresión (${textoDeFolios(impresion.folioDesde, impresion.folioHasta).toLowerCase()}). Los folios no se reutilizan; se baja la constancia.`,
    );
    await recargar();
    await descargar(() => apiImpresiones.constancia(impresion.id));
  }

  return { porAnular, enviando, errores, pedir, anular, cerrar: () => (porAnular.value = null) };
}
