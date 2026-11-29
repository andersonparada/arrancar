<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { filtrarLotes } from '../../composables/conteos/lotes-de-conteo';
import type { ArticuloLeido } from '../../composables/conteos/lotes-de-conteo';
import type { Lote } from '../../servicios/articulos.api';
import type { LineaDeConteo } from '../../servicios/conteos.api';

/**
 * El artículo leído se lleva por lotes: siempre se pregunta de cuál es lo que se va a contar. Los lotes de la lista del
 * conteo van primero; «Otro lote» ofrece los demás del artículo (el que está en la mano puede no estar en la lista).
 */
const props = defineProps<{
  articulo: ArticuloLeido;
  candidatas: LineaDeConteo[];
  lotes: Lote[] | null;
}>();
const emit = defineEmits<{ elegir: [linea: LineaDeConteo]; elegirLote: [lote: Lote]; otroLote: [] }>();
const texto = ref('');
const puedeVerLotes = computed(() => usarSesion().puede('inventarios.articulos.ver'));

const enLista = computed(() => new Set(props.candidatas.map((linea) => linea.loteId)));
const otros = computed(() =>
  filtrarLotes(props.lotes ?? [], texto.value).filter((lote) => !enLista.value.has(lote.id)),
);

function alEnviar(): void {
  const exacto = otros.value.find((lote) => lote.codigo.toLowerCase() === texto.value.trim().toLowerCase());
  const unico = otros.value.length === 1 ? otros.value[0] : undefined;
  const elegido = exacto ?? unico;
  if (elegido) emit('elegirLote', elegido);
}
</script>

<template>
  <div class="space-y-2">
    <p class="text-sm">
      <strong>{{ articulo.nombre }}</strong> se lleva por lotes. ¿De cuál es lo que va a contar?
    </p>
    <ul v-if="candidatas.length" class="space-y-2">
      <li v-for="linea in candidatas" :key="linea.loteId ?? 'sin'">
        <BotonBase variante="secundario" class="w-full justify-start" @click="emit('elegir', linea)">
          Lote {{ linea.loteCodigo ?? 'sin lote' }}
        </BotonBase>
      </li>
    </ul>
    <p v-if="!puedeVerLotes" role="note" class="text-sm">
      Solo puede elegir los lotes de la lista del conteo. Para contar otro lote, pida el permiso de ver artículos.
    </p>
    <BotonBase
      v-if="lotes === null"
      v-permiso="'inventarios.articulos.ver'"
      variante="secundario"
      class="w-full justify-start"
      @click="emit('otroLote')"
    >
      Otro lote
    </BotonBase>
    <form v-else v-permiso="'inventarios.articulos.ver'" class="space-y-2" role="search" @submit.prevent="alEnviar">
      <CampoTexto
        v-model="texto"
        etiqueta="Otro lote"
        tipo="search"
        sin-correccion
        placeholder="Escriba el código del lote y presione Enter"
      />
      <ul v-if="otros.length" class="space-y-2">
        <li v-for="lote in otros" :key="lote.id">
          <BotonBase variante="secundario" class="w-full justify-start" @click="emit('elegirLote', lote)">
            Lote {{ lote.codigo }}
          </BotonBase>
        </li>
      </ul>
      <p v-else role="note" class="text-sm">
        No hay otro lote con ese código. Si es un lote nuevo, regístrelo primero en la ficha del artículo.
      </p>
    </form>
  </div>
</template>
