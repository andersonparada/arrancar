<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import ConsejoDeSistema from '../componentes/dibujos/ConsejoDeSistema.vue';
import EntradaDeCoordenadas from '../componentes/dibujos/EntradaDeCoordenadas.vue';
import RevisionDeFigura from '../componentes/dibujos/RevisionDeFigura.vue';
import SistemasPosibles from '../componentes/dibujos/SistemasPosibles.vue';
import { usarTablaDeCoordenadas } from '../composables/dibujos/usar-tabla-de-coordenadas';

const props = defineProps<{ parcelaId: string }>();
const c = usarTablaDeCoordenadas(props.parcelaId);
const { parcela, cargando, texto, sistema, volteadas, lecturas, entendida, convirtiendo, figura, consejo, problema } =
  c;
const volver = computed(() => ({
  texto: 'Volver a la parcela',
  ruta: { name: 'parcelas.parcelas.ficha', params: { parcelaId: props.parcelaId }, query: { pestana: 'dibujo' } },
}));
</script>

<template>
  <div v-if="parcela" class="mx-auto max-w-2xl space-y-4">
    <EncabezadoPagina
      titulo="Dibujo desde coordenadas"
      :descripcion="`${parcela.codigo} · ${parcela.nombre}`"
      :volver="volver"
    />
    <EntradaDeCoordenadas
      v-model:texto="texto"
      v-model:sistema="sistema"
      :entendida="entendida"
      :convirtiendo="convirtiendo"
      :volteadas="volteadas"
      @convertir="c.convertir"
    />
    <ConsejoDeSistema :consejo="consejo" :problema="problema" @seguir="c.seguirConsejo" />
    <SistemasPosibles v-if="lecturas && sistema === 'no-se'" :lecturas="lecturas" @usar="sistema = $event" />
    <RevisionDeFigura
      v-if="figura"
      :key="c.clave.value"
      :figura="figura"
      :enviando="c.enviando.value"
      @guardar="c.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
</template>
