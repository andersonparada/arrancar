import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPorFacturar, type EntradaPorFacturar, type SalidaSinFactura } from '../../servicios/por-facturar.api';
import { esPrecio } from './edicion-de-me-llego';

/**
 * «No me van a dar factura»: se pregunta cuánto se va a pagar en total (no se le suma IVA) y el servidor dice qué
 * documento corresponde y con qué avisos.
 */
export function usarSalidaSinFactura(entrada: () => EntradaPorFacturar | null) {
  const abierta = ref(false);
  const total = ref('');
  const error = ref('');
  const salida = ref<SalidaSinFactura | null>(null);
  const consultando = ref(false);
  const avisos = usarAvisos();

  function abrir(): void {
    [total.value, error.value, salida.value, abierta.value] = ['', '', null, true];
  }

  async function consultar(): Promise<void> {
    const actual = entrada();
    const escrito = total.value.trim();
    error.value = escrito && !esPrecio(escrito) ? 'Escriba el total en quetzales, o déjelo vacío.' : '';
    if (!actual || error.value) return;
    consultando.value = true;
    await apiPorFacturar.sinFactura(actual.id, escrito || undefined).then(
      (respuesta) => (salida.value = respuesta),
      (fallo: Error) => avisos.error(fallo.message),
    );
    consultando.value = false;
  }

  return { abierta, total, error, salida, consultando, abrir, consultar, cerrar: () => (abierta.value = false) };
}
