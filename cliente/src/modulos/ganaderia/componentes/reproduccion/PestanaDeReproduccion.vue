<script setup lang="ts">
import { computed, reactive } from 'vue';
import { servicioNuevo } from '../../composables/reproduccion/edicion-de-servicio';
import { diagnosticoNuevo } from '../../composables/reproduccion/edicion-de-diagnostico';
import { partoNuevo } from '../../composables/reproduccion/edicion-de-parto';
import { secadoNuevo } from '../../composables/reproduccion/edicion-de-secado-y-destete';
import { usarReproduccionDeLaHembra } from '../../composables/reproduccion/usar-reproduccion-de-la-hembra';
import { camadaElegida, camadaPorDestetar } from '../../composables/reproduccion/detalles-de-camada';
import { tiene, type Especie } from '../../composables/especies';
import type { Parto } from '../../servicios/reproduccion.api';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import VentanaDeAnulacion from '../salidas/VentanaDeAnulacion.vue';
import BotonesDeReproduccion from './BotonesDeReproduccion.vue';
import CamadasDeLaCerda from './CamadasDeLaCerda.vue';
import CifrasDeLaCerda from './CifrasDeLaCerda.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoReproductivoDeLaHembra from './EstadoReproductivoDeLaHembra.vue';
import EventosDeReproduccion from './EventosDeReproduccion.vue';
import VentanaDeAnulacionDeParto from './VentanaDeAnulacionDeParto.vue';
import VentanasDeReproduccion from './VentanasDeReproduccion.vue';

/**
 * La pestaña Reproducción de la ficha de una hembra: su estado y su historia, con los botones de servicio, palpación,
 * parto y secado. «Secar» solo aparece mientras el servidor dice que está en lactancia; en cerdas el parto y el destete
 * son de la camada.
 */
const props = defineProps<{ animalId: string; rotulo: string; especie: Especie }>();
const emit = defineEmits<{ cambio: [] }>();
const esCerda = tiene(props.especie, 'camadas');
const r = usarReproduccionDeLaHembra(props.animalId, esCerda, () => emit('cambio'));
const anulacion = reactive(r.anulacion);
const destete = reactive(r.anulacionDeDestete);
const hembra = { id: props.animalId, rotulo: props.rotulo, especie: props.especie };
const sesion = usarSesion();
const porDestetar = computed(() =>
  esCerda && r.reproduccion.value ? camadaPorDestetar(r.reproduccion.value, hembra) : null,
);
const abrirParto = () => (esCerda ? r.ventanas.camada.abrir(hembra) : r.ventanas.parto.abrir(partoNuevo(hembra)));
const destetar = (parto: Parto) => r.ventanas.desteteDeCamada.abrir(camadaElegida(parto, hembra));
</script>

<template>
  <div v-if="r.reproduccion.value" class="space-y-4">
    <BotonesDeReproduccion
      v-if="sesion.puede('ganaderia.reproduccion.crear')"
      :es-cerda="esCerda"
      :en-lactancia="!!r.reproduccion.value.lactanciaVigente"
      :con-camada-por-destetar="!!porDestetar"
      @servicio="r.ventanas.servicio.abrir(servicioNuevo(hembra, sesion.usuario?.nombre ?? ''))"
      @diagnostico="r.ventanas.diagnostico.abrir(diagnosticoNuevo(hembra))"
      @parto="abrirParto"
      @secar="r.ventanas.secado.abrir(secadoNuevo(hembra))"
      @destetar="porDestetar && r.ventanas.desteteDeCamada.abrir(porDestetar)"
    />
    <CifrasDeLaCerda v-if="esCerda" :reproduccion="r.reproduccion.value" />
    <EstadoReproductivoDeLaHembra v-else :reproduccion="r.reproduccion.value" />
    <EventosDeReproduccion
      :reproduccion="r.reproduccion.value"
      :especie="especie"
      @eliminar-servicio="r.eliminarServicio"
      @eliminar-diagnostico="r.eliminarDiagnostico"
      @anular-parto="r.anularParto"
    >
      <template v-if="esCerda" #partos>
        <CamadasDeLaCerda
          :reproduccion="r.reproduccion.value"
          @destetar="destetar"
          @anular-destete="r.anulacionDeDestete.abrir"
          @anular-parto="r.anularParto"
        />
      </template>
    </EventosDeReproduccion>
  </div>
  <p v-else-if="r.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
    Su rol no puede ver la reproducción de los animales. Pida el permiso «Ver reproducción» al administrador.
  </p>
  <VentanasDeReproduccion :ventanas="r.ventanas" />
  <VentanaDeAnulacionDeParto
    v-model="anulacion.edicion"
    :errores="anulacion.errores"
    :enviando="anulacion.enviando"
    :camada="esCerda"
    @cerrar="anulacion.cerrar"
    @guardar="anulacion.guardar"
  />
  <VentanaDeAnulacion
    v-model="destete.edicion"
    titulo="Anular el destete"
    :rotulo="destete.edicion.registro ? `Destete del ${formatearFecha(destete.edicion.registro.fecha)}` : ''"
    consecuencia="Los lechones vuelven a la categoría y al lote que tenían antes."
    boton="Anular destete"
    :errores="destete.errores"
    :enviando="destete.enviando"
    @cerrar="destete.edicion.abierta = false"
    @guardar="destete.guardar"
  />
</template>
