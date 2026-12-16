<script setup lang="ts">
import { Flag } from 'lucide-vue-next';
import { reactive } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import CapturaPorArete from '../componentes/conteos/CapturaPorArete.vue';
import CuentasDeLaManga from '../componentes/conteos/CuentasDeLaManga.vue';
import { tituloDeConteo } from '../composables/conteos/textos-de-conteos';
import { usarMangaDeConteo } from '../composables/conteos/usar-manga-de-conteo';
import { VENTANAS_GANADERIA } from '../textos';

/** La Manga de conteo: se escribe el arete de cada animal y queda contado; al terminar se arman las cuentas por categoría. */
const props = defineProps<{ conteoId: string }>();
const m = usarMangaDeConteo(props.conteoId);
const busqueda = reactive(m.busqueda);
const vistos = reactive(m.vistos);
const terminado = reactive(m.terminado);
const ventana = VENTANAS_GANADERIA.mangaDeConteo;
const volver = {
  texto: 'Volver al conteo',
  ruta: { name: 'ganaderia.conteos.ficha', params: { conteoId: props.conteoId } },
};
</script>

<template>
  <div v-if="m.ficha.value" class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="`${tituloDeConteo(m.ficha.value)}. ${ventana.descripcion}`"
      :volver="volver"
    >
      <BotonBase
        v-if="m.abierto.value && m.fase.value === 'contando'"
        variante="secundario"
        :icono="Flag"
        @click="m.terminar"
      >
        Terminar la manga
      </BotonBase>
    </EncabezadoPagina>

    <EstadoVacio
      v-if="!m.abierto.value"
      :icono="Flag"
      titulo="Este conteo ya no se puede contar"
      descripcion="Solo un conteo abierto recibe animales. Abra otro conteo para volver a contar."
    >
      <BotonBase @click="m.irALaFicha">Ver el conteo</BotonBase>
    </EstadoVacio>
    <CapturaPorArete
      v-else-if="m.fase.value === 'contando'"
      v-model:texto="m.texto.value"
      :candidatos="busqueda.candidatos"
      :aviso="vistos.aviso"
      :aviso-de-busqueda="busqueda.aviso"
      :vistos="vistos.vistos"
      :total="m.ficha.value.animalesContados"
      :ocupado="vistos.enviando || busqueda.buscando"
      @intro="m.alIntro"
      @elegir="m.elegir"
      @deshacer="vistos.deshacer"
    />
    <template v-else>
      <CuentasDeLaManga
        v-model:por-potrero="terminado.porPotrero"
        :lineas="m.lineas.value"
        :se-puede="m.sePuedeCerrarDesdeAqui.value"
        :anotados="m.ficha.value.animalesContados"
        :guardando="terminado.guardandoCuentas"
        :potreros="m.nombresDePotreros.value"
        :sin-potrero="m.sinPotrero.value"
        @guardar="m.guardarCuentas"
        @seguir="m.irALaFicha"
      />
      <BotonBase variante="secundario" @click="m.seguirContando">Seguir contando</BotonBase>
    </template>
  </div>
  <p v-else-if="m.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else :titulo="ventana.titulo" :volver="volver" />
</template>
