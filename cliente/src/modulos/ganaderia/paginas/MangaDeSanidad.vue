<script setup lang="ts">
import { computed, reactive } from 'vue';
import { Flag } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import ActividadesDeLaManga from '../componentes/manga/ActividadesDeLaManga.vue';
import AplicacionesDeLaManga from '../componentes/manga/AplicacionesDeLaManga.vue';
import CapturaDeSanidad from '../componentes/manga/CapturaDeSanidad.vue';
import PendientesDeLaManga from '../componentes/manga/PendientesDeLaManga.vue';
import PreparacionDeManga from '../componentes/manga/PreparacionDeManga.vue';
import ResumenDeSanidad from '../componentes/manga/ResumenDeSanidad.vue';
import { retiroMasLargo } from '../composables/sanidad/aplicaciones-de-la-manga';
import { usarMangaDeSanidad } from '../composables/sanidad/usar-manga-de-sanidad';
import { VENTANAS_GANADERIA } from '../textos';

/** La Manga de sanidad: preparar la jornada, aplicar un producto animal por animal o a todo el lote, y terminar. */
const m = usarMangaDeSanidad();
const preparacion = reactive(m.preparacion);
const captura = reactive(m.captura);
const ventana = VENTANAS_GANADERIA.mangaDeSanidad;
const carne = computed(() => retiroMasLargo(captura.aplicadas, 'carne'));
const leche = computed(() => retiroMasLargo(captura.aplicadas, 'leche'));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-if="m.fase.value === 'capturando'" variante="secundario" :icono="Flag" @click="m.terminar">
        Terminar la manga
      </BotonBase>
    </EncabezadoPagina>
    <ActividadesDeLaManga v-if="m.fase.value === 'preparando'" actual="sanidad" />

    <p
      v-if="m.fase.value === 'preparando' && !preparacion.puedeAbrir"
      role="alert"
      class="rounded-lg border border-trigo-300 p-3 text-sm text-tierra-700 dark:text-tierra-200"
    >
      Su rol no puede abrir una manga: falta el permiso «Crear jornadas». Pídaselo al administrador.
    </p>
    <PreparacionDeManga
      v-else-if="m.fase.value === 'preparando'"
      v-model="preparacion.edicion"
      titulo="Preparar la manga de sanidad"
      ayuda-del-lote="Con un lote, puede aplicar el producto a todos los animales que faltan con un solo toque."
      :fincas="preparacion.fincas"
      :lotes="preparacion.opcionesDeLotes"
      :puede-elegir-lote="preparacion.puedeElegirLote"
      :errores="preparacion.errores"
      :enviando="preparacion.enviando"
      :falta="preparacion.falta"
      @abrir="preparacion.abrir"
    />

    <template v-else-if="m.jornada.value">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ m.jornada.value.localidadNombre
        }}<template v-if="m.jornada.value.loteNombre"> · lote {{ m.jornada.value.loteNombre }}</template> ·
        {{ formatearFecha(m.jornada.value.fecha) }} · {{ m.jornada.value.responsable }}
      </p>
      <ResumenDeSanidad
        v-if="m.fase.value === 'terminada'"
        :cabezas="captura.aplicadas.length"
        :retiro-de-carne="carne"
        :retiro-de-leche="leche"
        :nombre-del-lote="m.jornada.value.loteNombre"
        :pendientes="captura.pendientes"
        @nueva="m.nueva"
      />
      <template v-else>
        <CapturaDeSanidad v-model:texto="captura.texto" v-model:edicion="captura.edicion" :captura="captura" />
        <PendientesDeLaManga
          v-if="captura.pendientes"
          :pendientes="captura.pendientes"
          verbo="aplicar"
          @elegir="captura.aplicarA"
        />
        <AplicacionesDeLaManga :aplicadas="captura.aplicadas" @deshacer="captura.deshacer" />
      </template>
    </template>
  </div>
</template>
