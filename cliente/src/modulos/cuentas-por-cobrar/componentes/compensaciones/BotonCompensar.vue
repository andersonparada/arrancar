<script setup lang="ts">
import { ArrowLeftRight } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSePuedeCompensar } from '../../composables/compensaciones/usar-se-puede-compensar';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from '../../textos-de-compensaciones';

/** Solo aparece si la persona es cliente y proveedor, con algo por saldar de los dos lados. */
const props = defineProps<{ clienteId: string }>();
const router = useRouter();
const sePuede = usarSePuedeCompensar(() => props.clienteId);
const compensar = () =>
  router.push({ name: 'cuentas-por-cobrar.compensaciones.nueva', query: { clienteId: props.clienteId } });
</script>

<template>
  <BotonBase v-if="sePuede" :icono="ArrowLeftRight" @click="compensar">{{ TEXTOS.compensar }}</BotonBase>
</template>
