<script setup lang="ts">
import { usarPagoDesdeLasDeudas } from '../composables/dinero-guardado/paga-desde-las-deudas';
import { Coins, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDeConteos from '../componentes/dinero-guardado/PanelDeConteos.vue';
import PanelDeSalidas from '../componentes/dinero-guardado/PanelDeSalidas.vue';
import PestanasDelDinero from '../componentes/dinero-guardado/PestanasDelDinero.vue';
import SaldoGuardado from '../componentes/dinero-guardado/SaldoGuardado.vue';
import VentanasDelDinero from '../componentes/dinero-guardado/VentanasDelDinero.vue';
import { usarAccionesDelDinero } from '../composables/dinero-guardado/usar-acciones-del-dinero';
import { usarDineroGuardado } from '../composables/dinero-guardado/usar-dinero-guardado';
import { ayudaDelDineroGuardado, PERMISOS_DEL_DINERO, VENTANAS_DEL_DINERO } from '../textos-de-dinero-guardado';

/** El dinero cobrado sin caja que sigue guardado: anotar lo que sale, contarlo y explicar la diferencia. */
const ayuda = ayudaDelDineroGuardado(usarPagoDesdeLasDeudas().comprasPagadas());
const pantalla = usarDineroGuardado();
const acciones = usarAccionesDelDinero(pantalla);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_DEL_DINERO.titulo"
      :descripcion="VENTANAS_DEL_DINERO.descripcion"
      :ayuda="ayuda"
    />
    <div class="flex flex-col gap-2 sm:flex-row">
      <span v-permiso="PERMISOS_DEL_DINERO.darSalida" class="contents">
        <BotonBase :icono="Plus" @click="acciones.salida.abrir">{{ VENTANAS_DEL_DINERO.salida }}</BotonBase>
      </span>
      <span v-permiso="PERMISOS_DEL_DINERO.contar" class="contents">
        <BotonBase variante="secundario" :icono="Coins" @click="acciones.conteo.abrir">
          {{ VENTANAS_DEL_DINERO.conteo }}
        </BotonBase>
      </span>
    </div>
    <SaldoGuardado v-if="pantalla.saldo.value" v-bind="pantalla.saldo.value" />
    <PestanasDelDinero v-model="pantalla.pestana.value" :pestanas="pantalla.pestanas.value" />
    <div id="panel-del-dinero" role="tabpanel" :aria-labelledby="`pestana-${pantalla.pestana.value}`">
      <PanelDeSalidas
        v-if="pantalla.pestana.value === 'salidas'"
        :lista="pantalla.salidas"
        @anular="acciones.anularSalida"
      />
      <PanelDeConteos
        v-else-if="pantalla.pestanas.value.includes('conteos')"
        :lista="pantalla.conteos"
        @ajustar="acciones.ajuste.abrir"
        @anular="acciones.anularAjuste"
      />
    </div>
    <VentanasDelDinero :acciones="acciones" />
  </div>
</template>
