<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import { computed, reactive } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import DocumentosDeRespaldo from '../componentes/salidas/DocumentosDeRespaldo.vue';
import VentanaDeAnulacion from '../componentes/salidas/VentanaDeAnulacion.vue';
import { detallesDeBaja, tituloDeBaja } from '../composables/salidas/detalles-de-salidas';
import { ayudaDeSoporte } from '../composables/salidas/ayuda-de-soporte';
import { insigniaDeBaja } from '../composables/salidas/insignias-de-salidas';
import { consecuenciaDeAnularBaja } from '../composables/salidas/textos-de-salidas';
import { usarFichaDeBaja } from '../composables/salidas/usar-ficha-de-baja';
import { VENTANAS_GANADERIA } from '../textos';

/** La ficha de una baja: sus datos, qué tanto soporte tiene y los papeles que la respaldan. */
const props = defineProps<{ bajaId: string }>();
const f = usarFichaDeBaja(props.bajaId);
const { ficha } = f;
const anulacion = reactive(f.anulacion);
const sesion = usarSesion();
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.bajas.titulo}`, ruta: { name: 'ganaderia.bajas' } };
const ayuda = computed(() => (ficha.value ? ayudaDeSoporte(ficha.value) : undefined));
</script>

<template>
  <div v-if="ficha" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeBaja(ficha)" :volver="volver">
      <InsigniaBase v-if="ficha.estado === 'anulado'" tono="rojo">Anulada</InsigniaBase>
      <InsigniaBase v-else-if="insigniaDeBaja(ficha)" tono="trigo">{{ insigniaDeBaja(ficha) }}</InsigniaBase>
      <BotonBase
        v-if="ficha.estado === 'vigente' && ficha.tipo !== 'venta'"
        v-permiso="'ganaderia.bajas.anular'"
        variante="secundario"
        :icono="Ban"
        @click="anulacion.abrir(ficha)"
      >
        Anular la baja
      </BotonBase>
    </EncabezadoPagina>

    <p
      v-if="ficha.tipo === 'venta' && ficha.ventaId && sesion.puede('ganaderia.ventas.ver')"
      class="text-sm text-tierra-600 dark:text-tierra-300"
    >
      Esta baja es parte de la
      <RouterLink
        :to="{ name: 'ganaderia.ventas.ficha', params: { ventaId: ficha.ventaId } }"
        class="font-medium text-campo-800 underline-offset-2 hover:underline dark:text-campo-300"
      >
        venta {{ ficha.ventaNumero }}
      </RouterLink>
      : para deshacerla, anule la venta.
    </p>
    <DatosDelRegistro :detalles="detallesDeBaja(ficha, f.mostrarPeso)" />
    <DocumentosDeRespaldo
      :documentos="ficha.documentos"
      permiso-escribir="ganaderia.bajas.crear"
      :controlador="f.documentos"
      :cerrado="ficha.estado === 'anulado'"
      :ayuda="ayuda"
    />

    <VentanaDeAnulacion
      v-model="anulacion.edicion"
      titulo="Anular la baja"
      :rotulo="tituloDeBaja(ficha)"
      :consecuencia="consecuenciaDeAnularBaja(!!ficha.loteId)"
      boton="Anular la baja"
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.edicion.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="f.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Baja de animal" :volver="volver" />
</template>
