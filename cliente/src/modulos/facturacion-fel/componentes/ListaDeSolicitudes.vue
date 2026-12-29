<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { botonDe, type BotonDeSolicitud, type GrupoDeSolicitud } from '../composables/estado-de-solicitud';
import type { Solicitud } from '../servicios/solicitudes.api';
import TarjetaDeSolicitud from './TarjetaDeSolicitud.vue';

defineProps<{
  grupos: { clave: GrupoDeSolicitud; titulo: string; filas: Solicitud[] }[];
  puede: (permiso: string) => boolean;
  reintentando: string | null;
  hayMasTerminadas: boolean;
}>();
const emit = defineEmits<{ accion: [solicitud: Solicitud, accion: BotonDeSolicitud['accion']] }>();
</script>

<template>
  <div class="flex flex-col gap-6">
    <template v-for="grupo in grupos" :key="grupo.clave">
      <component
        :is="grupo.clave === 'terminadas' ? DetallePlegable : 'section'"
        v-if="grupo.filas.length"
        :aria-label="grupo.titulo"
      >
        <component
          :is="grupo.clave === 'terminadas' ? 'summary' : 'h2'"
          class="mb-3 text-base font-semibold"
          :class="grupo.clave === 'terminadas' ? 'cursor-pointer' : ''"
        >
          {{ grupo.titulo }} ({{ grupo.filas.length }})
        </component>
        <p v-if="grupo.clave === 'terminadas' && hayMasTerminadas" class="mb-3 text-sm text-tierra-500">
          Aquí están solo las terminadas más recientes. Lo que falta por resolver se muestra completo.
        </p>
        <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <li v-for="solicitud in grupo.filas" :key="solicitud.id" class="min-w-0">
            <TarjetaDeSolicitud
              :solicitud="solicitud"
              :boton="botonDe(solicitud, puede)"
              :cargando="reintentando === solicitud.id"
              @accion="emit('accion', solicitud, botonDe(solicitud, puede).accion)"
            />
          </li>
        </ul>
      </component>
    </template>
  </div>
</template>
