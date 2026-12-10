<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDeLabores from '../componentes/labores/PanelDeLabores.vue';
import { usarLabores } from '../composables/labores/usar-labores';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.labores;
const labores = usarLabores();
const router = useRouter();
const registrar = () => router.push({ name: 'cultivos.campo.labor' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'cultivos.labores.crear'" :icono="Plus" @click="registrar">
        {{ VENTANAS_CULTIVOS.registrarLabor.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <PanelDeLabores :labores="labores" con-filtro-de-ciclo />
  </div>
</template>
