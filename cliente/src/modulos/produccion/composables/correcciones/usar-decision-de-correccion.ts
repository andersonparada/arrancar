import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { sinAviso, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Correccion } from '../../servicios/correcciones.api';
import { apiCorrecciones } from '../../servicios/correcciones.api';
import { antesYDespues, cambioDePeso, faltaParaAprobar, type Decision } from './textos-de-correccion';

export type FormaDeCerrar = 'rechazar' | 'retirar';

const confirmacionDe = (correccion: Correccion) => ({
  titulo: `¿Aprobar la corrección del lote n.º ${correccion.ordenNumero}?`,
  mensaje:
    `${correccion.renglones
      .filter(cambioDePeso)
      .map((r) => `${r.nombre}: ${antesYDespues(r)}`)
      .join('. ')}. ` +
    'Cambia lo que hay en bodega y el costo por unidad. No se puede deshacer: para volver atrás se pide otra corrección.',
  textoConfirmar: 'Sí, aprobar',
});

const HECHO = { rechazar: 'Corrección rechazada.', retirar: 'Corrección retirada.' };

/** Rechazar (quien aprueba) o retirar (quien la pidió), con su motivo. */
function usarCierre(registro: Ref<Correccion | null>, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const cerrando = ref<FormaDeCerrar | null>(null);
  const formulario = usarFormulario();

  async function cerrar(motivo: string): Promise<void> {
    const forma = cerrando.value;
    if (!forma || !registro.value) return;
    const id = registro.value.id;
    const hecho = await formulario.enviar(() => apiCorrecciones[forma](id, motivo));
    if (!hecho) return;
    cerrando.value = null;
    avisos.exito(HECHO[forma]);
    await cargar();
  }

  return { cerrando, cerrar, erroresDeCierre: formulario.errores, cerrandoEnCurso: formulario.enviando };
}

/** Manda la aprobación; si no se puede, dice por qué y vuelve a mostrar lo que rige ahora. */
function usarAprobacion(decision: Ref<Decision>, cargar: () => Promise<void>) {
  const rechazo = ref('');
  async function mandar(correccion: Correccion): Promise<void> {
    const { confirmaciones, motivo } = decision.value;
    const datos = { huella: correccion.huella!, confirmaciones, motivo: motivo.trim() || null };
    try {
      await apiCorrecciones.aprobar(correccion.id, datos);
    } catch (error) {
      rechazo.value = (error as Error).message;
      await cargar();
      throw error;
    }
  }
  return { rechazo, mandar };
}

/** Aprobar: lo que se marca, la confirmación con el resumen y lo que falte, junto a donde se corrige. */
export function usarDecisionDeCorreccion(registro: Ref<Correccion | null>, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const decision = ref<Decision>({ confirmaciones: {}, motivo: '' });
  const { enviando, errores, enviar } = usarFormulario();
  const { rechazo, mandar } = usarAprobacion(decision, cargar);
  // Lo que se corrige deja de mostrar su error.
  watch(decision, () => (errores.value = sinAviso({})), { deep: true });

  async function aprobar(): Promise<void> {
    const correccion = registro.value;
    if (!correccion?.huella || enviando.value) return;
    rechazo.value = '';
    avisos.cerrarErrores();
    const falta = faltaParaAprobar(correccion, decision.value);
    if (falta) {
      errores.value = { [falta.campo]: falta.mensaje };
      return;
    }
    if (!(await avisos.confirmar(confirmacionDe(correccion)))) return;
    if (!(await enviar(() => mandar(correccion)))) return;
    avisos.exito('Corrección aprobada.');
    await cargar();
  }

  return { decision, aprobar, enviando, errores, rechazo, ...usarCierre(registro, cargar) };
}
