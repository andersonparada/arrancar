<script setup lang="ts">
import { CalendarClock, FileMinus2, ScrollText } from 'lucide-vue-next';
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import CastigosDelDocumento from '../componentes/castigos/CastigosDelDocumento.vue';
import NacioDelRechazo from '../componentes/NacioDelRechazo.vue';
import AjustesDelDocumento from '../componentes/saldos/AjustesDelDocumento.vue';
import VentanaDeVencimiento from '../componentes/VentanaDeVencimiento.vue';
import ResumenDeIntereses from '../componentes/intereses/ResumenDeIntereses.vue';
import { usarResumenDeIntereses } from '../composables/intereses/usar-resumen-de-intereses';
import { usarCastigosDelDocumento } from '../composables/castigos/usar-castigos-del-documento';
import { usarAjustesDelDocumento } from '../composables/saldos/usar-ajustes-del-documento';
import { notaConSaldoLibre, rutaParaAplicar } from '../composables/aplicaciones/edicion-de-aplicacion';
import {
  detallesDeContrasena,
  detallesDeFicha,
  detallesDeMontos,
  textoDeEstado,
  tituloDeDocumento,
  tonoDeEstado,
} from '../composables/detalles-de-documento';
import { usarCambioDeVencimiento, usarFichaDelDocumento } from '../composables/usar-ficha-del-documento';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';
import { VENTANAS_DE_APLICACIONES } from '../textos-de-aplicaciones';

/** La ficha de un documento por cobrar: sus datos, montos y contraseña del cliente, y cambiar su vencimiento. */
const props = defineProps<{ documentoId: string }>();
const router = useRouter();
const { datos: ficha, cargando, fallo, cargar } = usarFichaDelDocumento(() => props.documentoId);
const { intereses } = usarResumenDeIntereses(computed(() => ficha.value?.clienteId ?? null));
const vencimiento = usarCambioDeVencimiento(() => ficha.value, cargar);
const diferencias = usarAjustesDelDocumento(() => ficha.value, cargar);
const castigos = usarCastigosDelDocumento(() => ficha.value, cargar);
const volver = {
  texto: VENTANAS_CUENTAS_POR_COBRAR.documentos.titulo,
  ruta: { name: 'cuentas-por-cobrar.documentos' },
};
</script>

<template>
  <div v-if="ficha" class="space-y-6">
    <EncabezadoPagina :titulo="tituloDeDocumento(ficha)" :descripcion="ficha.clienteNombre" :volver="volver">
      <InsigniaBase class="self-center" :tono="tonoDeEstado(ficha.estado)">{{
        textoDeEstado(ficha.estado)
      }}</InsigniaBase>
      <InsigniaBase v-if="ficha.vencido" class="self-center" tono="rojo">Vencido</InsigniaBase>
      <BotonBase
        v-if="ficha.clase === 'cargo' && ficha.estado === 'vigente'"
        v-permiso="'cuentas-por-cobrar.documentos.editar'"
        variante="secundario"
        :icono="CalendarClock"
        @click="vencimiento.abrir"
      >
        Cambiar vencimiento
      </BotonBase>
      <BotonBase
        v-if="notaConSaldoLibre(ficha)"
        v-permiso="'cuentas-por-cobrar.cobros.aplicar'"
        :icono="FileMinus2"
        @click="router.push(rutaParaAplicar(ficha.clienteId, ficha.id))"
      >
        {{ VENTANAS_DE_APLICACIONES.aplicarDesdeLaFicha }}
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesDeFicha(ficha)" />
    <NacioDelRechazo :documento="ficha" />
    <ResumenDeIntereses :intereses="intereses" :cliente-id="ficha.clienteId" :cargo-id="ficha.id" />
    <section aria-labelledby="montos">
      <h2 id="montos" class="mb-2 text-sm font-semibold">Montos</h2>
      <DatosDelRegistro :detalles="detallesDeMontos(ficha)" />
    </section>
    <AjustesDelDocumento :diferencias="diferencias" />
    <CastigosDelDocumento :del-documento="castigos" :documento="ficha" />
    <section v-if="detallesDeContrasena(ficha).length" aria-labelledby="contrasena">
      <h2 id="contrasena" class="mb-2 text-sm font-semibold">Contraseña del cliente</h2>
      <DatosDelRegistro :detalles="detallesDeContrasena(ficha)" />
    </section>
    <RouterLink
      v-permiso="'cuentas-por-cobrar.documentos.ver'"
      :to="{ name: 'cuentas-por-cobrar.estado-de-cuenta', params: { clienteId: ficha.clienteId } }"
      class="inline-flex items-center gap-1.5 rounded text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
    >
      <ScrollText class="size-4" aria-hidden="true" />
      Estado de cuenta de {{ ficha.clienteNombre }}
    </RouterLink>

    <VentanaDeVencimiento
      v-model="vencimiento.edicion.value"
      :errores="vencimiento.errores.value"
      :enviando="vencimiento.enviando.value"
      @cerrar="vencimiento.cerrar"
      @guardar="vencimiento.cambiar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">
    No se pudo cargar el documento. Vuelva a la lista e intente de nuevo.
  </p>
</template>
