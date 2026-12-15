<script setup lang="ts">
import { reactive } from 'vue';
import { HeartCrack } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeSalidas from '../componentes/salidas/FiltrosDeSalidas.vue';
import { detallesDeBaja, textoDelEstado, tituloDeBaja } from '../composables/salidas/detalles-de-salidas';
import { insigniaDeBaja } from '../composables/salidas/insignias-de-salidas';
import { OPCIONES_DE_TIPO_DE_BAJA } from '../composables/salidas/textos-de-salidas';
import { usarBajas } from '../composables/salidas/usar-bajas';
import { VENTANAS_GANADERIA } from '../textos';

/** Las bajas de animales; «Solo sin soporte» muestra las que piden un papel (acta, informe, denuncia) y no lo tienen. */
const props = defineProps<{ soloSinSoporte?: boolean }>();
const l = usarBajas(props.soloSinSoporte ?? false);
const filtro = reactive(l.filtro);
const extras = reactive(l.extras);
const ventana = VENTANAS_GANADERIA.bajas;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'ganaderia.bajas.crear'"
        :icono="HeartCrack"
        @click="$router.push({ name: 'ganaderia.bajas.nueva' })"
      >
        Dar de baja un animal
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeSalidas v-model="filtro" :fincas="l.fincas.value" :rango-al-reves="l.rangoAlReves.value">
      <CampoSelector v-model="extras.tipo" etiqueta="Cómo salió" :opciones="OPCIONES_DE_TIPO_DE_BAJA" />
      <div class="flex items-end pb-2.5">
        <CampoInterruptor v-model="extras.sinSoporte" etiqueta="Solo las que no tienen soporte" />
      </div>
    </FiltrosDeSalidas>

    <p v-if="l.cargando.value && !l.registros.value.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!l.registros.value.length"
      :icono="HeartCrack"
      :titulo="extras.sinSoporte ? 'Todas las bajas tienen su soporte' : 'No hay bajas con estos filtros'"
      descripcion="Aquí quedan los animales que salieron del hato sin venderse, con el papel que respalda cada caso."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="baja in l.registros.value" :key="baja.id">
        <TarjetaDeRegistro
          :titulo="tituloDeBaja(baja)"
          :detalles="detallesDeBaja(baja, l.mostrarPeso)"
          permiso="ganaderia.bajas.crear"
          :insignia="textoDelEstado(baja.estado) ?? insigniaDeBaja(baja)"
          :destino="{ name: 'ganaderia.bajas.ficha', params: { bajaId: baja.id } }"
          sin-editar
        />
      </li>
    </ul>
  </div>
</template>
