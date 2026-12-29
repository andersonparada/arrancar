import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos } from '../../servicios/presupuestos.api';
import {
  faltantesDeNoPrevisto,
  mesPorOmision,
  noPrevistoNuevo,
  solicitudDeNoPrevisto,
  type EdicionDeNoPrevisto,
} from './no-previsto';

interface Contexto {
  presupuestoId: string;
  meses: Ref<string[]>;
  recargar: () => Promise<void>;
}

/** La ventana «Agregar algo no previsto» de un presupuesto en uso. */
export function usarNoPrevisto({ presupuestoId, meses, recargar }: Contexto) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeNoPrevisto>(noPrevistoNuevo());

  function abrir(): void {
    errores.value = {};
    const zonaHoraria = sesion.config('core.regional.zona_horaria', 'America/Guatemala');
    edicion.value = noPrevistoNuevo(true, mesPorOmision(meses.value, zonaHoraria));
  }
  const cerrar = () => (edicion.value = noPrevistoNuevo());

  async function guardar(): Promise<void> {
    const faltantes = faltantesDeNoPrevisto(edicion.value);
    if (Object.keys(faltantes).length) return void (errores.value = faltantes);
    const solicitud = solicitudDeNoPrevisto(edicion.value);
    const bien = await enviar(() => apiPresupuestos.agregarNoPrevisto(presupuestoId, solicitud));
    // Si falló pudo haber entrado y perderse la respuesta: se relee para que se vea.
    if (!bien) return recargar();
    avisos.exito('Agregado.');
    cerrar();
    await recargar();
  }

  const exigeMotivo = () => sesion.config('presupuestos.cambios.exigir_motivo', false);
  return { edicion, enviando, errores, exigeMotivo, abrir, cerrar, guardar };
}
