<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  clasesDeRetiro,
  detallesDeRetiro,
  OPCIONES_DE_CLASE_DE_RETIRO,
  fichaDeLoRetirado,
  tituloDeAnimalEnRetiro,
} from '../composables/sanidad/detalles-de-retiro';
import { usarEnRetiro } from '../composables/sanidad/usar-en-retiro';
import { VENTANAS_GANADERIA } from '../textos';

/** Los animales en retiro: su leche no se entrega y su carne no se vende ni se consume hasta la fecha que dice cada uno. */
const ventana = VENTANAS_GANADERIA.enRetiro;
const { filtro, registros, cargando, fallo, fincas, nombreDeFinca } = usarEnRetiro();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <div class="mb-4 grid gap-3 sm:max-w-xl sm:grid-cols-2">
      <CampoSelector v-model="filtro.clase" etiqueta="Retiro de" :opciones="OPCIONES_DE_CLASE_DE_RETIRO" />
      <CampoSelector v-if="fincas.length > 1" v-model="filtro.localidadId" etiqueta="Finca" :opciones="fincas" />
    </div>

    <p v-if="cargando && !registros.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">
      No se pudo cargar la lista. Revise la conexión y vuelva a abrir esta pantalla.
    </p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="ShieldCheck"
      titulo="Ningún animal está en retiro"
      descripcion="Cuando aplique un producto con días de retiro, el animal aparece aquí hasta que pase la fecha: así sabe qué leche no entregar y qué animales no vender."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Animales en retiro">
      <li v-for="animal in registros" :key="animal.animalId ?? animal.loteId">
        <TarjetaDeRegistro
          :titulo="tituloDeAnimalEnRetiro(animal)"
          :detalles="detallesDeRetiro(animal, nombreDeFinca(animal.localidadId))"
          :permiso="fichaDeLoRetirado(animal).permiso"
          :insignia="clasesDeRetiro(animal)"
          :destino="fichaDeLoRetirado(animal).destino"
          sin-editar
          solo-lectura
        />
      </li>
    </ul>
  </div>
</template>
