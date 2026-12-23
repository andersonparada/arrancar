<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { UserPlus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { enlacesDelReparto } from '../../composables/jornadas/enlaces-del-reparto';
import { tieneElDiaCompleto } from '../../composables/jornadas/edicion-de-reparto';
import { SIN_NADIE_HALLADO, textoFueraDeLaFecha } from '../../composables/jornadas/textos-de-las-altas';
import type { DatosParaLasAltas, PersonaFueraDeLaFecha, PersonaSugerida } from '../../servicios/jornadas.api';
import AvisosAntesDelAlta from './AvisosAntesDelAlta.vue';

/** Buscar a alguien que no salió en la lista y, si no existe y se puede, darlo de alta. */
defineProps<{
  hallados: PersonaSugerida[] | null;
  fuera: PersonaFueraDeLaFecha[];
  datos: DatosParaLasAltas | null;
  puedeDarDeAlta: boolean;
}>();
const emit = defineEmits<{ agregar: [persona: PersonaSugerida]; alta: [nombres: string]; recargar: [] }>();
const buscar = defineModel<string>({ required: true });
const sesion = usarSesion();
const { fichaDelTrabajador } = enlacesDelReparto(sesion.puede);
</script>

<template>
  <div class="space-y-2">
    <CampoTexto v-model="buscar" etiqueta="Agregar a alguien que no está" tipo="search" placeholder="Nombre o código" />
    <ul v-if="hallados" class="space-y-1" aria-live="polite">
      <li v-for="persona in hallados.slice(0, 10)" :key="persona.trabajadorId">
        <BotonBase
          class="w-full !justify-start"
          variante="secundario"
          :deshabilitado="tieneElDiaCompleto(persona)"
          @click="emit('agregar', persona)"
        >
          {{ persona.nombre }} ({{ persona.codigo }}){{ tieneElDiaCompleto(persona) ? ' · ya tiene el día' : '' }}
        </BotonBase>
      </li>
      <li v-for="persona in fuera" :key="persona.trabajadorId" class="rounded-xl bg-trigo-300/30 p-3 text-sm">
        <RouterLink
          v-if="fichaDelTrabajador"
          :to="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: persona.trabajadorId } }"
          class="font-medium underline"
          target="_blank"
          >{{ persona.nombre }} ({{ persona.codigo }})</RouterLink
        >
        <span v-else class="font-medium">{{ persona.nombre }} ({{ persona.codigo }})</span>
        · {{ textoFueraDeLaFecha(persona) }}
      </li>
      <li v-if="!hallados.length && !fuera.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ SIN_NADIE_HALLADO }}
      </li>
    </ul>
    <AvisosAntesDelAlta v-if="puedeDarDeAlta" :datos="datos" @recargar="emit('recargar')">
      <BotonBase variante="fantasma" :icono="UserPlus" @click="emit('alta', buscar.trim())">
        Dar de alta a una persona nueva
      </BotonBase>
    </AvisosAntesDelAlta>
    <p v-else class="text-xs text-tierra-500">
      Si no está registrada, pida que la dé de alta alguien con permiso de registrar trabajadores.
    </p>
  </div>
</template>
