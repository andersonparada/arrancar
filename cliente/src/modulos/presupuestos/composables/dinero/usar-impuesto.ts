import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { apiDinero, type ImpuestoDelMes } from '../../servicios/dinero.api';

export interface EdicionDeImpuesto {
  impuesto: ImpuestoDelMes | null;
  mes: string;
  monto: string;
  motivo: string;
}

const cerrado = (): EdicionDeImpuesto => ({ impuesto: null, mes: '', monto: '', motivo: '' });

function solicitudDe({ impuesto, mes, monto, motivo }: EdicionDeImpuesto) {
  return { mes, clase: impuesto!.clase, monto: monto.trim(), motivo: textoONulo(motivo) };
}

/** Cambiar el impuesto de un mes, o volver al calculado. */
export function usarImpuesto(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeImpuesto>(cerrado());
  const cerrar = () => (edicion.value = cerrado());

  function abrir(mes: string, impuesto: ImpuestoDelMes): void {
    errores.value = {};
    edicion.value = { impuesto, mes, monto: impuesto.monto, motivo: impuesto.motivo ?? '' };
  }

  async function terminar(accion: () => Promise<unknown>, hecho: string): Promise<void> {
    if (!(await enviar(accion))) return;
    avisos.exito(hecho);
    cerrar();
    await recargar();
  }

  function guardar(): Promise<void> {
    const solicitud = solicitudDe(edicion.value);
    return terminar(() => apiDinero.cambiarImpuesto(solicitud), 'Impuesto cambiado.');
  }

  function volver(): Promise<void> {
    const { impuesto, mes } = edicion.value;
    return terminar(() => apiDinero.volverAlCalculado(mes, impuesto!.clase), 'Vuelve a ser el calculado.');
  }

  return { edicion, enviando, errores, abrir, cerrar, guardar, volver };
}
