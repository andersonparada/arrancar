import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarPendientes } from '../dias-pendientes/usar-pendientes';
import { apiLabores } from '../../servicios/labores.api';
import type { EnlacesDeLabores, Labor, PrecioQueNoAlcanza } from '../../servicios/labores.tipos';
import { detallesDeLaTarjeta, filtrarLabores, insigniaDeLaLabor } from './detalles-de-labor';
import { usarEnlaces } from './usar-enlaces';
import { FORMATOS, hoyEnIso } from './formatos';
import { preciosCortos } from './precios-cortos';
import { usarVentanaDeLabor } from './usar-ventana-de-labor';
import { usarTraerDeCultivos } from './usar-traer-de-cultivos';
import { usarVentanaDePrecio } from './usar-ventana-de-precio';

const SIN_LABORES: Labor[] = [];
const SIN_CORTOS: PrecioQueNoAlcanza[] = [];

/** Lo que se ve de la lista según lo buscado. */
function usarBusqueda(labores: Ref<Labor[]>, enlaces: Ref<EnlacesDeLabores | null>) {
  const texto = ref('');
  const conInactivas = ref(false);
  const conGanado = usarSesion().moduloActivo('ganaderia');
  const visibles = computed(() =>
    filtrarLabores(labores.value, texto.value, conInactivas.value).map((labor) => ({
      labor,
      detalles: detallesDeLaTarjeta(labor, FORMATOS, conGanado),
      insignia: insigniaDeLaLabor(labor, enlaces.value),
    })),
  );
  return { texto, conInactivas, visibles };
}

function usarPreciosCortos() {
  const ve = usarSesion().puede('planilla.precios-de-labor.ver');
  return usarCarga(
    async () => (ve ? apiLabores.preciosQueNoAlcanzan() : SIN_CORTOS),
    SIN_CORTOS,
    'No se pudieron revisar los precios contra el salario mínimo.',
  );
}

/** Para saber cuáles no han dicho en qué se trabajan. */
function usarEnlacesAlAbrir() {
  const enlaces = usarEnlaces();
  void enlaces.cargar();
  return enlaces;
}

/** La lista de labores con los precios que ya no alcanzan (estos, solo con `precios-de-labor.ver`). */
export function usarLabores() {
  const router = useRouter();
  const lista = usarCarga(() => apiLabores.listar(), SIN_LABORES, 'No se pudieron cargar las labores.');
  const cortos = usarPreciosCortos();
  const irALaFicha = (labor: Labor) => router.push({ name: 'planilla.labores.ficha', params: { laborId: labor.id } });

  const pendientes = usarPendientes();
  const enlaces = usarEnlacesAlAbrir();
  const recargar = () => Promise.all([lista.cargar(), cortos.cargar(), pendientes.cargar(), enlaces.cargar()]);

  return {
    preciosPendientes: computed(() => pendientes.textosDePrecios.value(pendientes.datos.value.precios)),
    labores: lista.datos,
    cargando: lista.cargando,
    fallo: lista.fallo,
    cargar: lista.cargar,
    cortos: computed(() => preciosCortos(cortos.datos.value, hoyEnIso(), FORMATOS)),
    ...usarBusqueda(lista.datos, enlaces.enlaces),
    ventanaDeLabor: usarVentanaDeLabor(irALaFicha),
    ventanaDePrecio: usarVentanaDePrecio(recargar),
    traer: usarTraerDeCultivos(recargar),
  };
}
