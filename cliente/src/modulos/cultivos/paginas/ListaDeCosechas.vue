<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDeCosechas from '../componentes/cosechas/PanelDeCosechas.vue';
import { usarCosechas } from '../composables/cosechas/usar-cosechas';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.cosechas;
const cosechas = usarCosechas();
const router = useRouter();
const registrar = () => router.push({ name: 'cultivos.campo.cosecha' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'cultivos.cosechas.crear'" :icono="Plus" @click="registrar">
        {{ VENTANAS_CULTIVOS.registrarCosecha.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <PanelDeCosechas :cosechas="cosechas" con-filtro-de-ciclo />
  </div>
</template>
