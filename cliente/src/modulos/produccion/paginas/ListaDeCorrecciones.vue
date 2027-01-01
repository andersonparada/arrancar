<script setup lang="ts">
import { Scale } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { AYUDA_PRODUCCION, VACIOS_PRODUCCION } from '../ayuda';
import TarjetasDeCorrecciones from '../componentes/correcciones/TarjetasDeCorrecciones.vue';
import { usarListaDeCorrecciones } from '../composables/correcciones/usar-lista-de-correcciones';
import { VENTANAS_PRODUCCION } from '../textos';

const ventana = VENTANAS_PRODUCCION.correcciones;
const router = useRouter();
const { soloPendientes, registros, cargando, vacia } = usarListaDeCorrecciones();
const PESTANAS = [
  { valor: true, texto: 'Por aprobar' },
  { valor: false, texto: 'Todas' },
] as const;
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_PRODUCCION.correcciones"
    />
    <div class="mb-4 flex gap-2" role="group" aria-label="Cuáles correcciones ver">
      <BotonBase
        v-for="pestana in PESTANAS"
        :key="pestana.texto"
        pequeno
        :variante="soloPendientes === pestana.valor ? 'primario' : 'secundario'"
        :aria-pressed="soloPendientes === pestana.valor"
        @click="soloPendientes = pestana.valor"
      >
        {{ pestana.texto }}
      </BotonBase>
    </div>
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="vacia && soloPendientes" class="text-sm">No hay correcciones por aprobar.</p>
    <EstadoVacio
      v-else-if="vacia"
      :icono="Scale"
      :titulo="VACIOS_PRODUCCION.correcciones.titulo"
      :descripcion="VACIOS_PRODUCCION.correcciones.descripcion"
      :accion="VACIOS_PRODUCCION.correcciones.accion"
      @accion="router.push({ name: 'produccion.lotes' })"
    />
    <TarjetasDeCorrecciones v-else :correcciones="registros" />
  </div>
</template>
