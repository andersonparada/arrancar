<script setup lang="ts">
import { History, Pencil, Power, PowerOff, Tag, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { tituloDeForma } from '../../composables/labores/detalles-de-labor';
import type { FormaDeLabor } from '../../servicios/labores.tipos';
import PreciosDeLaForma from './PreciosDeLaForma.vue';

/** Una manera de pagar la labor, con lo que vale hoy. */
defineProps<{ forma: FormaDeLabor }>();
const emit = defineEmits<{ precio: []; historial: []; editar: []; estado: []; eliminar: [] }>();
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-3">
    <div class="flex items-start justify-between gap-2">
      <h3 class="min-w-0 font-semibold wrap-break-word">{{ tituloDeForma(forma) }}</h3>
      <InsigniaBase v-if="!forma.activo" tono="rojo">Inactiva</InsigniaBase>
      <InsigniaBase v-else-if="forma.predeterminada" tono="campo">Se propone primero</InsigniaBase>
    </div>
    <PreciosDeLaForma :forma="forma" />
    <div class="mt-auto space-y-2">
      <span
        v-if="forma.activo && !forma.usaJornalDeLaPersona"
        v-permiso="'planilla.precios-de-labor.crear'"
        class="flex flex-col"
      >
        <BotonBase :icono="Tag" @click="emit('precio')">Poner precio</BotonBase>
      </span>
      <div class="flex flex-wrap gap-1">
        <span v-if="!forma.usaJornalDeLaPersona" v-permiso="'planilla.precios-de-labor.ver'" class="contents">
          <BotonBase variante="fantasma" pequeno :icono="History" @click="emit('historial')">Historial</BotonBase>
        </span>
        <span v-permiso="'planilla.labores.editar'" class="contents">
          <BotonBase variante="fantasma" pequeno :icono="Pencil" @click="emit('editar')">Editar</BotonBase>
          <BotonBase variante="fantasma" pequeno :icono="forma.activo ? PowerOff : Power" @click="emit('estado')">
            {{ forma.activo ? 'Inactivar' : 'Reactivar' }}
          </BotonBase>
        </span>
        <span v-permiso="'planilla.labores.eliminar'" class="contents">
          <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('eliminar')">Eliminar</BotonBase>
        </span>
      </div>
    </div>
  </TarjetaBase>
</template>
