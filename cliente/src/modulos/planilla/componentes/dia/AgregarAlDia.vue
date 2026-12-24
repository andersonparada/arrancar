<script setup lang="ts">
import { UserPlus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { SIN_NADIE_HALLADO, textoFueraDeLaFecha } from '../../composables/jornadas/textos-de-las-altas';
import type { DatosParaAltasDelDia, PersonaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import type { PersonaFueraDeLaFecha } from '../../servicios/jornadas.api';
import AvisosAntesDelAlta from '../jornadas/AvisosAntesDelAlta.vue';

/** Buscar a alguien que no salió en la lista y, si no existe y se puede, darlo de alta. */
defineProps<{
  halladas: PersonaDeLaPantalla[] | null;
  fuera: PersonaFueraDeLaFecha[];
  datos: DatosParaAltasDelDia | null;
  cuadrillaId: string;
  puedeDarDeAlta: boolean;
}>();
const emit = defineEmits<{ agregar: [persona: PersonaDeLaPantalla]; alta: []; recargar: [] }>();
const buscar = defineModel<string>({ required: true });
</script>

<template>
  <div class="space-y-2">
    <CampoTexto v-model="buscar" etiqueta="Agregar a alguien" tipo="search" placeholder="Nombre o código" />
    <ul v-if="halladas" class="space-y-1" aria-live="polite">
      <li v-for="persona in halladas" :key="persona.trabajadorId">
        <BotonBase
          class="w-full !justify-start"
          variante="secundario"
          :deshabilitado="persona.yaAnotado >= 1"
          @click="emit('agregar', persona)"
        >
          {{ persona.nombre }} ({{ persona.codigo }}){{ persona.yaAnotado >= 1 ? ' · ya tiene el día' : '' }}
        </BotonBase>
      </li>
      <li v-for="persona in fuera" :key="persona.trabajadorId" class="rounded-xl bg-trigo-300/30 p-3 text-sm">
        <span class="font-medium">{{ persona.nombre }} ({{ persona.codigo }})</span> ·
        {{ textoFueraDeLaFecha(persona) }}
      </li>
      <li v-if="!halladas.length && !fuera.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ SIN_NADIE_HALLADO }}
      </li>
    </ul>
    <AvisosAntesDelAlta v-if="puedeDarDeAlta" :datos="datos && { ...datos, cuadrillaId }" @recargar="emit('recargar')">
      <BotonBase variante="fantasma" :icono="UserPlus" @click="emit('alta')">Dar de alta a una persona nueva</BotonBase>
    </AvisosAntesDelAlta>
    <p v-else class="text-xs text-tierra-500">
      Si no está registrada, pida que la dé de alta alguien con permiso de registrar trabajadores.
    </p>
  </div>
</template>
