<script setup lang="ts">
import { computed } from 'vue';
import { Plus, Scale } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import PestanasDeCifras from '../componentes/cifras/PestanasDeCifras.vue';
import TarjetaDeCifra from '../componentes/cifras/TarjetaDeCifra.vue';
import VentanaDeCifra from '../componentes/cifras/VentanaDeCifra.vue';
import { PESTANAS, pestanaDe } from '../composables/cifras/catalogo-de-cifras';
import { usarAltaDeCifra } from '../composables/cifras/usar-alta-de-cifra';
import { usarCifrasDeLaLey } from '../composables/cifras/usar-cifras-de-la-ley';
import { VENTANAS_PLANILLA } from '../textos';

/** Soporte → Parámetros legales: las cifras de la ley que usa la planilla, con su vigencia; soporte agrega, nadie borra. */
const ventana = VENTANAS_PLANILLA.parametrosLegales;
const { tabla, modo, fecha, soloHistorial, tarjetas, cargando, recargar } = usarCifrasDeLaLey();
const alta = usarAltaDeCifra(recargar);
const pestana = computed(() => pestanaDe(tabla.value));
const verRige = computed(() => modo.value === 'vigente' && !soloHistorial.value);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase :icono="Plus" @click="alta.abrir(tabla)">{{ pestana.agregar }}</BotonBase>
    </EncabezadoPagina>

    <PestanasDeCifras v-model="tabla" :pestanas="PESTANAS" />

    <section id="panel-de-cifras" role="tabpanel" :aria-labelledby="`pestana-de-cifras-${tabla}`">
      <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">{{ pestana.descripcion }}</p>
      <div v-if="!soloHistorial" class="mb-4 flex flex-wrap items-end gap-3">
        <div class="flex gap-1" role="group" aria-label="Qué mostrar">
          <BotonBase
            :variante="modo === 'vigente' ? 'primario' : 'secundario'"
            :aria-pressed="modo === 'vigente'"
            @click="modo = 'vigente'"
          >
            Lo que rige
          </BotonBase>
          <BotonBase
            :variante="modo === 'historial' ? 'primario' : 'secundario'"
            :aria-pressed="modo === 'historial'"
            @click="modo = 'historial'"
          >
            Historial completo
          </BotonBase>
        </div>
        <div v-if="verRige" class="w-44">
          <CampoTexto v-model="fecha" tipo="date" etiqueta="Rige en la fecha" />
        </div>
      </div>

      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <EstadoVacio
        v-else-if="!tarjetas.length"
        :icono="Scale"
        :titulo="verRige ? 'Nada rige en esa fecha' : 'Todavía no hay cifras cargadas'"
        :descripcion="
          verRige
            ? 'Pruebe con una fecha más reciente o mire el historial completo.'
            : 'Las de 2026 las siembra la migración de Planilla. Si no aparecen, revise que la base esté migrada.'
        "
      />
      <ul v-else class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <li v-for="cifra in tarjetas" :key="cifra.id"><TarjetaDeCifra :cifra="cifra" /></li>
      </ul>
    </section>

    <VentanaDeCifra
      v-model="alta.edicion.value"
      :errores="alta.errores.value"
      :enviando="alta.enviando.value"
      :contexto="alta.contexto.value"
      @cerrar="alta.cerrar"
      @guardar="alta.guardar"
      @agregar-escalon="alta.agregarEscalon"
      @quitar-escalon="alta.quitarEscalon"
      @copiar-escala="alta.copiarEscalaVigente"
    />
  </div>
</template>
