import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiVacaciones, type GoceRegistrado } from '../../servicios/vacaciones.api';
import { goceCerrado, solicitudDeGoce, type EdicionDeGoce } from './edicion-de-goce';
import { usarCalculoDelGoce } from './usar-calculo-del-goce';
import { usarConstanciaDeVacaciones } from './usar-constancia-de-vacaciones';
import { usarPagoDelGoce } from './usar-pago-del-goce';

/** Guarda el goce y, si se pidió, prepara la planilla que lo paga. */
function usarGuardado(edicion: Ref<EdicionDeGoce>, alGuardar: () => unknown) {
  const registrado = ref<GoceRegistrado | null>(null);
  const { enviando, errores, enviar } = usarFormulario();
  const pago = usarPagoDelGoce();
  const cerrar = (): void => void (edicion.value = goceCerrado());

  async function guardar(conPago = false): Promise<void> {
    const { trabajadorId } = edicion.value;
    let nuevo: GoceRegistrado | null = null;
    const bien = await enviar(async () => (nuevo = await apiVacaciones.registrar(solicitudDeGoce(edicion.value))));
    if (!bien || !nuevo || !trabajadorId) return;
    registrado.value = nuevo;
    await alGuardar();
    if (conPago && (await pago.prepararElPago(trabajadorId, nuevo))) cerrar();
  }

  return { registrado, enviando, errores, cerrar, guardar, puedePagar: pago.puedePagar };
}

/**
 * La ventana de vacaciones: se escribe quién, desde cuándo y cuántos días; el servidor hace la cuenta. Al guardar queda
 * lo registrado a la vista para imprimir la constancia, o se pasa a la planilla que las paga.
 */
export function usarGoceDeVacaciones(alGuardar: () => unknown) {
  const edicion = ref<EdicionDeGoce>(goceCerrado());
  const guardado = usarGuardado(edicion, alGuardar);

  function abrir(trabajadorId: string | null = null): void {
    guardado.registrado.value = null;
    guardado.errores.value = {};
    edicion.value = { ...goceCerrado(), abierta: true, trabajadorId };
  }

  return { edicion, abrir, ...guardado, ...usarCalculoDelGoce(edicion), constancia: usarConstanciaDeVacaciones() };
}
