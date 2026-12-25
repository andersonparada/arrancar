import { ref } from 'vue';
import { crearErrores } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { repartirErrores, type ErroresDeFactura } from './errores-de-factura';

/** Lo que dijo el servidor al rechazar la venta: en cada casilla y, completo, junto al botón. */
export function usarErroresDeFactura() {
  const datos = crearErrores();
  const lineas = ref<ErroresDeFactura['lineas']>({});
  const rechazo = ref<string | null>(null);

  function limpiar(): void {
    [datos.value, lineas.value, rechazo.value] = [{}, {}, null];
  }

  function recibir(error: unknown, claves: number[]): void {
    const campos = error instanceof ErrorApi ? error.erroresCampos : [];
    if (campos.length === 0) return void (rechazo.value = error instanceof Error ? error.message : null);
    const repartidos = repartirErrores(campos, claves);
    [datos.value, lineas.value, rechazo.value] = [repartidos.datos, repartidos.lineas, repartidos.resumen];
  }

  return { datos, lineas, rechazo, limpiar, recibir };
}
