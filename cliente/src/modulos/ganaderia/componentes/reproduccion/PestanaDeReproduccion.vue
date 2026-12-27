<script setup lang="ts">
import { reactive } from 'vue';
import { Baby, Droplets, HeartHandshake, Stethoscope } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { servicioNuevo } from '../../composables/reproduccion/edicion-de-servicio';
import { diagnosticoNuevo } from '../../composables/reproduccion/edicion-de-diagnostico';
import { partoNuevo } from '../../composables/reproduccion/edicion-de-parto';
import { secadoNuevo } from '../../composables/reproduccion/edicion-de-secado-y-destete';
import { usarReproduccionDeLaHembra } from '../../composables/reproduccion/usar-reproduccion-de-la-hembra';
import type { Especie } from '../../composables/especies';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoReproductivoDeLaHembra from './EstadoReproductivoDeLaHembra.vue';
import EventosDeReproduccion from './EventosDeReproduccion.vue';
import VentanaDeAnulacionDeParto from './VentanaDeAnulacionDeParto.vue';
import VentanasDeReproduccion from './VentanasDeReproduccion.vue';

/**
 * La pestaña Reproducción de la ficha de una hembra: su estado y su historia, con los botones de servicio, palpación,
 * parto y secado. «Secar» solo aparece mientras el servidor dice que está en lactancia.
 */
const props = defineProps<{ animalId: string; rotulo: string; especie: Especie }>();
const r = usarReproduccionDeLaHembra(props.animalId);
const anulacion = reactive(r.anulacion);
const hembra = { id: props.animalId, rotulo: props.rotulo };
const sesion = usarSesion();
</script>

<template>
  <div v-if="r.reproduccion.value" class="space-y-4">
    <div v-if="sesion.puede('ganaderia.reproduccion.crear')" class="flex flex-wrap gap-2">
      <BotonBase
        :icono="HeartHandshake"
        @click="r.ventanas.servicio.abrir(servicioNuevo(hembra, sesion.usuario?.nombre ?? ''))"
      >
        Servicio
      </BotonBase>
      <BotonBase :icono="Stethoscope" @click="r.ventanas.diagnostico.abrir(diagnosticoNuevo(hembra))">Palpar</BotonBase>
      <BotonBase :icono="Baby" @click="r.ventanas.parto.abrir(partoNuevo(hembra))">Parto</BotonBase>
      <BotonBase
        v-if="r.reproduccion.value.lactanciaVigente"
        variante="secundario"
        :icono="Droplets"
        @click="r.ventanas.secado.abrir(secadoNuevo(hembra))"
      >
        Secar
      </BotonBase>
    </div>
    <EstadoReproductivoDeLaHembra :reproduccion="r.reproduccion.value" />
    <EventosDeReproduccion
      :reproduccion="r.reproduccion.value"
      :especie="especie"
      @eliminar-servicio="r.eliminarServicio"
      @eliminar-diagnostico="r.eliminarDiagnostico"
      @anular-parto="r.anularParto"
    />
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
    @cerrar="anulacion.cerrar"
    @guardar="anulacion.guardar"
  />
</template>
