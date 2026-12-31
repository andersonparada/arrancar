import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPorFacturar, type EntradaPorFacturar } from '../../servicios/por-facturar.api';
import { REVISE_LOS_CAMPOS } from '../compartido/avisos-del-formulario';
import { erroresDelPrecio, preciosNuevos, preciosSolicitados, type EdicionDePrecio } from './edicion-de-precio';

/** «Completar el precio» de lo que se anotó sin él y no tenía con qué estimarlo. */
export function usarPrecioDeLaEntrada(alTerminar: () => Promise<void>) {
  const abierta = ref(false);
  const edicion = ref<EdicionDePrecio[]>([]);
  const entradaId = ref('');
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  function abrir(entrada: EntradaPorFacturar): void {
    entradaId.value = entrada.id;
    errores.value = {};
    edicion.value = preciosNuevos(entrada);
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    errores.value = erroresDelPrecio(edicion.value);
    if (Object.keys(errores.value).length) return avisos.error(REVISE_LOS_CAMPOS);
    const precios = preciosSolicitados(edicion.value);
    if (!(await enviar(() => apiPorFacturar.completarPrecio(entradaId.value, precios)))) return;
    abierta.value = false;
    avisos.exito('Precio anotado: lo que faltaba ya entró a la bodega.');
    await alTerminar();
  }

  return { abierta, edicion, enviando, errores, abrir, guardar };
}
