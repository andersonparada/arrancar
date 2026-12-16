<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDePerdidas from '../componentes/perdidas/PanelDePerdidas.vue';
import { usarPerdidas } from '../composables/perdidas/usar-perdidas';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.perdidas;
const perdidas = usarPerdidas();
const router = useRouter();
const registrar = () => router.push({ name: 'cultivos.campo.perdida' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'cultivos.perdidas.crear'" :icono="Plus" @click="registrar">
        {{ VENTANAS_CULTIVOS.registrarPerdida.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <PanelDePerdidas :perdidas="perdidas" con-filtro-de-ciclo />
  </div>
</template>
