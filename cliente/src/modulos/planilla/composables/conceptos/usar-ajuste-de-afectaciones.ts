import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import {
  ajusteAbiertoDe,
  ajusteCerrado,
  cambiosDeAjuste,
  solicitudDeAjuste,
  type EdicionDeAjuste,
} from './ajuste-de-afectaciones';

/** Resume lo que cambia y pide confirmar; si no cambia ninguna base, avisa y no sigue. */
async function confirmarAjuste(actual: Concepto, ajuste: EdicionDeAjuste): Promise<boolean> {
  const avisos = usarAvisos();
  const cambios = cambiosDeAjuste(actual, ajuste.afectaciones);
  if (cambios.length === 0) {
    avisos.info('No cambió ninguna base: no hay nada que ajustar.');
    return false;
  }
  return avisos.confirmar({
    titulo: 'Ajustar lo que afecta el concepto',
    mensaje: `Se va a ajustar «${actual.nombre}». ${cambios.join('. ')}. Queda en la bitácora con su motivo y el concepto se marca como ajustado.`,
    textoConfirmar: 'Ajustar',
  });
}

/**
 * Ajustar a mano lo que afecta un concepto (permiso y motivo propios): antes de enviar se muestra el resumen de lo que
 * cambia, y al guardar el concepto de la pantalla se reemplaza por el que devuelve el servidor.
 */
export function usarAjusteDeAfectaciones(concepto: Ref<Concepto | null>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const ajuste = ref<EdicionDeAjuste>(ajusteCerrado());

  function abrir(): void {
    if (!concepto.value) return;
    errores.value = {};
    ajuste.value = ajusteAbiertoDe(concepto.value);
  }

  async function guardar(): Promise<void> {
    const actual = concepto.value;
    if (!actual || !(await confirmarAjuste(actual, ajuste.value))) return;
    const solicitud = solicitudDeAjuste(ajuste.value);
    const aceptado = await enviar(async () => {
      concepto.value = await apiConceptos.ajustarAfectaciones(actual.id, solicitud);
    });
    if (!aceptado) return;
    avisos.exito('Afectaciones ajustadas.');
    ajuste.value.abierta = false;
  }

  return { ajuste, enviando, errores, abrir, guardar };
}
