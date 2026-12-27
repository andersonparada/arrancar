<script setup lang="ts">
import { Syringe } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeRetiro from './AvisoDeRetiro.vue';
import ListaDeAplicaciones from './ListaDeAplicaciones.vue';
import type { Aplicacion, SanidadDelAnimal } from '../../servicios/aplicaciones.api';

/** La pestaña Sanidad: el retiro vigente en grande y las aplicaciones, de la más reciente a la más antigua. */
defineProps<{ sanidad: SanidadDelAnimal | null }>();
const emit = defineEmits<{ aplicar: []; anular: [aplicacion: Aplicacion]; eliminar: [aplicacion: Aplicacion] }>();
</script>

<template>
  <EstadoVacio
    v-if="!sanidad?.aplicaciones.length"
    :icono="Syringe"
    titulo="Este animal todavía no tiene aplicaciones"
    descripcion="Anote aquí una vacuna o una medicina, o aplíquela a todo el lote desde la Manga de sanidad."
  >
    <BotonBase v-permiso="'ganaderia.sanidad.crear'" :icono="Syringe" @click="emit('aplicar')">Aplicar ahora</BotonBase>
  </EstadoVacio>
  <div v-else class="space-y-4">
    <AvisoDeRetiro
      :carne="sanidad.enRetiroDeCarne ? sanidad.retiroDeCarneHasta : null"
      :leche="sanidad.enRetiroDeLeche ? sanidad.retiroDeLecheHasta : null"
    />
    <TarjetaBase>
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">Aplicaciones</h2>
        <BotonBase v-permiso="'ganaderia.sanidad.crear'" :icono="Syringe" pequeno @click="emit('aplicar')">
          Aplicar
        </BotonBase>
      </div>
      <ListaDeAplicaciones
        :aplicaciones="sanidad.aplicaciones"
        @anular="(a) => emit('anular', a)"
        @eliminar="(a) => emit('eliminar', a)"
      />
    </TarjetaBase>
  </div>
</template>
