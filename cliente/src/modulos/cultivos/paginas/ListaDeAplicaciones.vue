<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDeAplicaciones from '../componentes/aplicaciones/PanelDeAplicaciones.vue';
import { usarAplicaciones } from '../composables/aplicaciones/usar-aplicaciones';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.aplicaciones;
const aplicaciones = usarAplicaciones();
const router = useRouter();
const registrar = () => router.push({ name: 'cultivos.campo.insumos' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'cultivos.aplicaciones.crear'" :icono="Plus" @click="registrar">
        {{ VENTANAS_CULTIVOS.aplicarInsumos.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <PanelDeAplicaciones :aplicaciones="aplicaciones" con-filtro-de-ciclo />
  </div>
</template>
