import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCosechas, type Cosecha } from '../../servicios/cosechas.api';
import { numeroDeCosecha, resumenDeAnulacionDeCosecha } from './detalles-de-cosecha';
import { usarPedirParcela } from './usar-pedir-parcela';

/** Lo escrito en la ventana de anular una cosecha. */
export interface EdicionDeAnulacionDeCosecha {
  abierta: boolean;
  motivo: string;
  cosecha: Cosecha | null;
}

const CERRADA: EdicionDeAnulacionDeCosecha = { abierta: false, motivo: '', cosecha: null };

/** Anular una cosecha con su motivo: la ventana dice qué pasa con la bodega y el costo; al salir bien recarga la lista. */
export function usarAnulacionDeCosecha(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const pedir = usarPedirParcela();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeCosecha>({ ...CERRADA });
  const abrir = (cosecha: Cosecha) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', cosecha };
  };

  async function guardar(): Promise<void> {
    const { cosecha, motivo } = edicion.value;
    if (!cosecha) return;
    if (!(await enviar(() => apiCosechas.anular(cosecha.id, motivo.trim())))) return;
    avisos.exito(`Cosecha ${numeroDeCosecha(cosecha)} anulada.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.cosecha ? resumenDeAnulacionDeCosecha(edicion.value.cosecha, pedir()) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}
