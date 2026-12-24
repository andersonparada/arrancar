<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { computed, ref } from 'vue';
import { Keyboard, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { opcionesDePotreros, conOpcionTodas } from '../../composables/animales/opciones-de-animal';
import type { FiltrosDelHato } from '../../composables/animales/filtros-del-hato';
import { NOMBRES_DE_PROPIEDAD, nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { NOMBRES_DE_ESPECIE, type Especie } from '../../composables/especies';
import type { PotreroParaElegir } from '../../servicios/catalogos.api';

/** El buscador grande y los filtros del hato; en el celular, los filtros van plegados para dejar ver la lista. */
const props = defineProps<{
  fincas: OpcionDeRegistro[];
  potreros: PotreroParaElegir[];
  especies: Especie[];
  categorias: string[];
  hayFiltros: boolean;
}>();
const filtros = defineModel<FiltrosDelHato>({ required: true });
const emit = defineEmits<{ quitar: [] }>();

const teclado = ref<'numeric' | 'text'>('numeric');
const alternarTeclado = () => (teclado.value = teclado.value === 'numeric' ? 'text' : 'numeric');

const fincas = computed(() => conOpcionTodas(props.fincas, 'Todas las fincas'));
const potreros = computed(() =>
  conOpcionTodas(opcionesDePotreros(props.potreros, filtros.value.localidadId), 'Todos los potreros'),
);
const especies = computed(() =>
  conOpcionTodas(
    props.especies.map((valor) => ({ valor: valor as Especie | null, texto: NOMBRES_DE_ESPECIE[valor] })),
    'Todas las especies',
  ),
);
const categorias = computed(() =>
  conOpcionTodas(
    props.categorias.map((valor) => ({ valor: valor as string | null, texto: nombreDeCategoria(valor) })),
    'Todas las categorías',
  ),
);
const propiedades = conOpcionTodas(opcionesDeLista(NOMBRES_DE_PROPIEDAD, false), 'Toda propiedad');
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="flex items-end gap-2">
      <CampoTexto
        v-model="filtros.texto"
        class="min-w-0 flex-1"
        etiqueta="Buscar por arete, DIIO o nombre"
        tipo="search"
        :modo-de-entrada="teclado"
        sin-correccion
        placeholder="Ejemplo: 0123"
      />
      <BotonBase
        variante="secundario"
        :icono="Keyboard"
        :aria-label="teclado === 'numeric' ? 'Cambiar a teclado de letras' : 'Cambiar a teclado numérico'"
        @click="alternarTeclado"
      >
        {{ teclado === 'numeric' ? 'abc' : '123' }}
      </BotonBase>
    </div>
    <DetallePlegable class="mt-3" :abrir="hayFiltros">
      <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium text-tierra-700 dark:text-tierra-200">
        Filtros{{ hayFiltros ? ' (activos)' : '' }}
      </summary>
      <div class="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-3">
        <CampoSelector v-model="filtros.localidadId" etiqueta="Finca" :opciones="fincas" />
        <CampoSelector
          v-model="filtros.parcelaId"
          etiqueta="Potrero"
          :opciones="potreros"
          :deshabilitado="!filtros.localidadId"
        />
        <CampoSelector
          v-if="props.especies.length > 1"
          v-model="filtros.especie"
          etiqueta="Especie"
          :opciones="especies"
        />
        <CampoSelector v-model="filtros.categoria" etiqueta="Categoría" :opciones="categorias" />
        <CampoSelector v-model="filtros.propiedad" etiqueta="De quién es" :opciones="propiedades" />
      </div>
      <div v-if="hayFiltros" class="mt-3 flex justify-end">
        <BotonBase variante="fantasma" pequeno :icono="X" @click="emit('quitar')">Quitar filtros</BotonBase>
      </div>
    </DetallePlegable>
  </TarjetaBase>
</template>
