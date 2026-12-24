<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { sePuedeComoExtra, type EdicionDeAtencion } from '../../composables/dias-pendientes/edicion-de-atencion';
import OpcionesDelDia from '../dia/OpcionesDelDia.vue';

/** Cómo se atiende: pagarlo como horas extra, o decir con qué monto se pagó aparte. */
defineProps<{ conceptos: { valor: string; texto: string }[]; novedades: { valor: string; texto: string }[] }>();
const edicion = defineModel<EdicionDeAtencion>({ required: true });
const atenciones = computed(() => ({
  ...(sePuedeComoExtra(edicion.value.pendiente.causa) ? { pagada_como_extra: 'Pagar como horas extra' } : {}),
  pagada_aparte: 'Se pagó aparte',
}));
const ORIGENES = { nuevo: 'Anotar el monto ahora', existente: 'Ya está anotado' } as const;
</script>

<template>
  <div class="space-y-3">
    <OpcionesDelDia
      etiqueta="Cómo se atiende"
      :opciones="atenciones as Record<EdicionDeAtencion['atencion'], string>"
      :elegida="edicion.atencion"
      @elegir="edicion.atencion = $event"
    />
    <template v-if="edicion.atencion === 'pagada_aparte'">
      <OpcionesDelDia
        etiqueta="De dónde sale el monto"
        :opciones="ORIGENES"
        :elegida="edicion.origen"
        @elegir="edicion.origen = $event"
      />
      <template v-if="edicion.origen === 'nuevo'">
        <CampoSelector
          v-model="edicion.conceptoId"
          etiqueta="Concepto"
          requerido
          :opciones="conceptos"
          texto-vacio="Elija el concepto"
        />
        <CampoTexto
          :model-value="edicion.monto"
          etiqueta="Monto (Q)"
          requerido
          modo-de-entrada="decimal"
          @update:model-value="edicion.monto = String($event ?? '')"
        />
      </template>
      <CampoSelector
        v-else
        v-model="edicion.novedadId"
        etiqueta="Monto ya anotado"
        requerido
        :opciones="novedades"
        :ayuda="novedades.length ? undefined : 'Esta persona no tiene montos anotados a mano.'"
        texto-vacio="Elija el monto"
      />
    </template>
  </div>
</template>
