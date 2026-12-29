<script setup lang="ts">
import { useRouter } from 'vue-router';
import { MapPinned } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltrosDelPlano from '../componentes/dibujos/FiltrosDelPlano.vue';
import LienzoDelPlano from '../componentes/dibujos/LienzoDelPlano.vue';
import ListaDelPlano from '../componentes/dibujos/ListaDelPlano.vue';
import { usarPlanoDeFinca } from '../composables/dibujos/usar-plano-de-finca';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import { VENTANAS_PARCELAS } from '../textos';

const ventana = VENTANAS_PARCELAS.plano;
const router = useRouter();
const p = usarPlanoDeFinca();
const { localidadId, localidades, plano, cargando, filtros, visibles, lienzo, figuras, opciones, aqui } = p;
const { ajustes } = usarAjustesDeSuperficie();
const abrir = (parcelaId: string) =>
  router.push({ name: 'parcelas.parcelas.ficha', params: { parcelaId }, query: { pestana: 'dibujo' } });
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <FiltrosDelPlano
      v-if="localidades.length"
      v-model:localidad-id="localidadId"
      v-model:filtros="filtros"
      :localidades="localidades"
      :opciones="opciones"
    />
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!localidades.length"
      :icono="MapPinned"
      titulo="Todavía no hay parcelas"
      descripcion="Registre las parcelas de su finca; después podrá dibujarlas caminando."
    />
    <template v-else>
      <LienzoDelPlano
        v-if="lienzo"
        :figuras="figuras"
        :lienzo="lienzo"
        :aqui="aqui"
        @abrir="abrir"
        @ubicarme="p.ubicarme"
      />
      <EstadoVacio
        v-else
        :icono="MapPinned"
        titulo="Ninguna parcela de esta finca está dibujada"
        descripcion="Abra una parcela, entre a la pestaña «Dibujo» y toque «Caminar el terreno»."
      />
      <ListaDelPlano
        :parcelas="visibles"
        :sin-dibujo="plano.sinDibujo"
        :avisos="plano.avisos"
        :revision-incompleta="plano.revisionIncompleta"
        :ajustes="ajustes"
      />
    </template>
  </div>
</template>
