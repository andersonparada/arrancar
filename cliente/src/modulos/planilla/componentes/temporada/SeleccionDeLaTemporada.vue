<script setup lang="ts">
import { computed } from 'vue';
import { SearchX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Trabajador } from '../../servicios/trabajadores.api';

/** Las personas que se pueden terminar, con filtro por grupo de pago y buscador, y una casilla por persona. */
const props = defineProps<{
  personas: Trabajador[];
  grupos: GrupoDePago[];
  elegidas: Record<string, true>;
  /** Quienes ya van aparte con otra causa: no necesitan el botón. */
  aparte: string[];
  error?: string;
}>();
const emit = defineEmits<{ alternar: [id: string]; otraCausa: [id: string]; marcarTodas: []; desmarcarTodas: [] }>();
const filtro = defineModel<{ grupoDePagoId: string | null; texto: string }>('filtro', { required: true });

const opcionesDeGrupo = computed(() => [
  { valor: null as string | null, texto: 'Todos los grupos' },
  ...props.grupos
    .map((g) => ({ valor: g.id as string | null, texto: g.nombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
]);
const marcadasAqui = computed(() => props.personas.filter((p) => props.elegidas[p.id]).length);
</script>

<template>
  <section class="space-y-3" aria-labelledby="titulo-de-personas">
    <h2 id="titulo-de-personas" class="text-base font-semibold">Quiénes terminan</h2>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoSelector
        v-if="grupos.length"
        v-model="filtro.grupoDePagoId"
        etiqueta="Grupo de pago"
        :opciones="opcionesDeGrupo"
      />
      <CampoTexto v-model="filtro.texto" etiqueta="Buscar persona" tipo="search" placeholder="Nombre o código" />
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <p class="mr-auto text-sm" aria-live="polite">
        <strong>{{ marcadasAqui }}</strong> de {{ personas.length }} marcadas en esta lista
      </p>
      <BotonBase variante="secundario" pequeno :deshabilitado="!personas.length" @click="emit('marcarTodas')">
        Marcar todas
      </BotonBase>
      <BotonBase variante="secundario" pequeno :deshabilitado="!marcadasAqui" @click="emit('desmarcarTodas')">
        Quitar marcas
      </BotonBase>
    </div>
    <EstadoVacio
      v-if="!personas.length"
      :icono="SearchX"
      titulo="Nadie coincide"
      descripcion="Pruebe con otro grupo o con otro nombre. Solo salen las personas con relación vigente."
    />
    <ul
      v-else
      class="divide-y divide-tierra-100 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li v-for="persona in personas" :key="persona.id" class="flex items-center gap-2 pr-3">
        <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-3">
          <input
            type="checkbox"
            class="size-5 shrink-0 accent-campo-700"
            :checked="elegidas[persona.id] === true"
            @change="emit('alternar', persona.id)"
          />
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium">{{ persona.nombre }}</span>
            <span class="block truncate text-xs text-tierra-500">{{ persona.codigo }}</span>
          </span>
          <InsigniaBase v-if="persona.esMadre" tono="trigo">Madre trabajadora</InsigniaBase>
        </label>
        <BotonBase
          v-if="elegidas[persona.id] && !aparte.includes(persona.id)"
          variante="secundario"
          pequeno
          :aria-label="`Elegir otra causa para ${persona.nombre}`"
          @click="emit('otraCausa', persona.id)"
        >
          Otra causa
        </BotonBase>
      </li>
    </ul>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </section>
</template>
