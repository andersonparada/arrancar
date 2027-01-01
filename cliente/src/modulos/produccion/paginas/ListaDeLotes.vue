<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { AYUDA_PRODUCCION } from '../ayuda';
import AvisoDeCostosPendientes from '../componentes/costos/AvisoDeCostosPendientes.vue';
import PreguntaDeCostos from '../componentes/costos/PreguntaDeCostos.vue';
import AvisoDeCorreccionesPendientes from '../componentes/correcciones/AvisoDeCorreccionesPendientes.vue';
import TarjetasDeLotes from '../componentes/lotes/TarjetasDeLotes.vue';
import { usarCorreccionesVistas } from '../composables/correcciones/usar-correcciones-vistas';
import { usarListaDeLotes } from '../composables/lotes/usar-lista-de-lotes';
import { VENTANAS_PRODUCCION } from '../textos';

const ventana = VENTANAS_PRODUCCION.lotes;
const { estado, registros, cargando } = usarListaDeLotes();
const { correcciones, pendientes } = usarCorreccionesVistas();
const router = useRouter();
const anotar = () => router.push({ name: 'produccion.lotes.nuevo' });
const PESTANAS = [
  { valor: 'terminada', texto: 'Hechos' },
  { valor: 'anulada', texto: 'Anulados' },
] as const;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_PRODUCCION.lotes">
      <BotonBase v-permiso="'produccion.ordenes.crear'" :icono="Plus" @click="anotar">
        {{ VENTANAS_PRODUCCION.hiceUnLote.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <AvisoDeCorreccionesPendientes :cuantas="pendientes.length" />
    <PreguntaDeCostos />
    <AvisoDeCostosPendientes />
    <div class="mb-4 flex gap-2" role="group" aria-label="Cuáles lotes ver">
      <BotonBase
        v-for="pestana in PESTANAS"
        :key="pestana.valor"
        pequeno
        :variante="estado === pestana.valor ? 'primario' : 'secundario'"
        :aria-pressed="estado === pestana.valor"
        @click="estado = pestana.valor"
      >
        {{ pestana.texto }}
      </BotonBase>
    </div>
    <TarjetasDeLotes
      :lotes="registros"
      :cargando="cargando"
      :anulados="estado === 'anulada'"
      :correcciones="correcciones"
    />
  </div>
</template>
