import { ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiLabores } from '../../servicios/labores.api';
import type { FormaDeLabor, Labor } from '../../servicios/labores.tipos';
import * as cambios from './cambios-de-labor';
import { usarHistorial } from './usar-historial';
import { usarVentanaDeForma } from './usar-ventana-de-forma';
import { usarVentanaDeLabor } from './usar-ventana-de-labor';
import { usarVentanaDePrecio } from './usar-ventana-de-precio';

/** Los cambios de estado y las eliminaciones de la ficha. */
function usarCambios(labor: { value: Labor | null }, cargar: () => Promise<unknown>) {
  const router = useRouter();
  const recargarSi = async (hecho: Promise<boolean>) => {
    if (await hecho) await cargar();
  };
  return {
    cambiarEstado: () => labor.value && recargarSi(cambios.cambiarEstadoDeLabor(labor.value)),
    eliminar: async () => {
      if (labor.value && (await cambios.eliminarLabor(labor.value))) await router.push({ name: 'planilla.labores' });
    },
    cambiarEstadoDeForma: (forma: FormaDeLabor) =>
      labor.value && recargarSi(cambios.cambiarEstadoDeForma(labor.value, forma)),
    eliminarForma: (forma: FormaDeLabor) => labor.value && recargarSi(cambios.eliminarForma(labor.value, forma)),
  };
}

/** Las ventanas de forma y de precio: al crear una forma que lleva precio, se pide de una vez. */
function usarPreciosDeLaFicha(labor: Ref<Labor | null>, cargar: () => Promise<unknown>) {
  const puedePonerPrecio = usarSesion().puede('planilla.precios-de-labor.crear');
  const ventanaDePrecio = usarVentanaDePrecio(cargar);
  const ponerPrecio = (forma: FormaDeLabor) =>
    labor.value && ventanaDePrecio.abrir({ labor: labor.value.nombre, forma, localidadId: null });
  const ventanaDeForma = usarVentanaDeForma(labor, (forma) =>
    forma.usaJornalDeLaPersona || !puedePonerPrecio ? undefined : ponerPrecio(forma),
  );
  return { ventanaDeForma, ventanaDePrecio, ponerPrecio };
}

/** La ficha de una labor: sus formas de pago, sus precios y lo que se puede cambiar. */
export function usarFichaDeLabor(laborId: string) {
  const labor = ref<Labor | null>(null);
  const { cargando, cargar } = usarCarga(
    async () => (labor.value = await apiLabores.obtener(laborId)),
    null,
    'No se pudo cargar la labor.',
  );
  const precios = usarPreciosDeLaFicha(labor, cargar);

  return {
    labor,
    cargando,
    conGanado: usarSesion().moduloActivo('ganaderia'),
    ventanaDeLabor: usarVentanaDeLabor((guardada) => (labor.value = guardada)),
    ...precios,
    historial: usarHistorial(cargar),
    ...usarCambios(labor, cargar),
  };
}
