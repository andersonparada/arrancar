<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { usarFichaDeCiclo } from '../../composables/ciclos/usar-ficha-de-ciclo';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { guiaTrasCierreActiva } from '../../composables/cosechas/guia-tras-cierre';
import { usarSubproductosDelCultivo } from '../../composables/cosechas/usar-subproductos-del-cultivo';
import type { Ciclo } from '../../servicios/ciclos.api';
import GuiaDeSubproductoTrasCierre from '../cosechas/GuiaDeSubproductoTrasCierre.vue';
import PanelDeCosechas from '../cosechas/PanelDeCosechas.vue';
import PanelDePerdidas from '../perdidas/PanelDePerdidas.vue';
import PestanaDeProduccionEsperada from '../produccion-esperada/PestanaDeProduccionEsperada.vue';

/** Las pestañas de la ficha del ciclo que llegan con la cosecha: sus cosechas, sus pérdidas y la producción esperada. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDeCiclo>; ciclo: Ciclo; pestana: string }>();
const router = useRouter();
const sesion = usarSesion();
const mostrarGuia = computed(
  () =>
    props.ciclo.estado === 'cerrado' &&
    guiaTrasCierreActiva(sesion.config('cultivos.cosechas.subproducto_tras_cierre', 'rechazar')),
);
const subproductos = usarSubproductosDelCultivo(props.ciclo.cultivoId);
const registrar = (name: string) => router.push({ name, query: { cicloId: props.ciclo.id } });
</script>

<template>
  <div v-if="pestana === 'cosechas' && ficha.cosechas">
    <div v-if="ciclo.estado === 'en_curso'" v-permiso="'cultivos.cosechas.crear'" class="mb-4">
      <BotonBase :icono="Plus" @click="registrar('cultivos.campo.cosecha')">Registrar cosecha</BotonBase>
    </div>
    <GuiaDeSubproductoTrasCierre
      v-if="mostrarGuia"
      class="mb-4"
      :cuales="subproductos"
      en-ficha
      @reabrir="ficha.cierres.reapertura.abrir"
    />
    <PanelDeCosechas :cosechas="ficha.cosechas" />
  </div>
  <div v-else-if="pestana === 'perdidas' && ficha.perdidas">
    <div v-if="ciclo.estado === 'en_curso'" v-permiso="'cultivos.perdidas.crear'" class="mb-4">
      <BotonBase :icono="Plus" @click="registrar('cultivos.campo.perdida')">Registrar pérdida</BotonBase>
    </div>
    <PanelDePerdidas :perdidas="ficha.perdidas" />
  </div>
  <PestanaDeProduccionEsperada v-else-if="pestana === 'produccion'" :ciclo="ciclo" :editable="ficha.abierto.value" />
</template>
