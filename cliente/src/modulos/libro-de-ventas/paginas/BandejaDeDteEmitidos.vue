<script setup lang="ts">
import { ref } from 'vue';
import { Plus, Upload } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import AvisoDeVentaYaAnotada from '@/modulos/core/componentes/AvisoDeVentaYaAnotada.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDeLaBandeja from '../componentes/bandeja/PanelDeLaBandeja.vue';
import PestanasDeLaBandeja from '../componentes/bandeja/PestanasDeLaBandeja.vue';
import VentanaDeImportarDeLaSat from '../componentes/bandeja/VentanaDeImportarDeLaSat.vue';
import { usarImportarDeLaSat } from '../composables/bandeja/usar-importar-de-la-sat';
import type { EstadoDeDte } from '../servicios/dte-emitidos.api';
import { IMPORTAR_DE_LA_SAT as importar, VENTANA_DE_DTE_EMITIDOS as ventana } from '../textos-de-la-bandeja';
import { VENTANA_DE_DOCUMENTOS } from '../textos-de-documentos';

/** «DTE emitidos (SAT)»: lo que la SAT dice que la empresa emitió, para registrarlo en lote. */
const router = useRouter();
const pestana = ref<EstadoDeDte>('pendiente');
// Al cargar un archivo se recargan las pestañas: lo nuevo aparece en Pendientes sin salir de la pantalla.
const recarga = ref(0);
const importacion = usarImportarDeLaSat(() => recarga.value++);
const volver = { texto: VENTANA_DE_DOCUMENTOS.titulo, ruta: { name: 'libro-de-ventas.documentos' } };
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver">
      <BotonBase
        v-permiso="'libro-de-ventas.documentos.importar'"
        variante="secundario"
        :icono="Upload"
        aria-describedby="ayuda-de-importar"
        @click="importacion.abrir"
      >
        {{ importar.cargarArchivo }}
      </BotonBase>
      <BotonBase
        v-permiso="'libro-de-ventas.documentos.crear'"
        variante="secundario"
        :icono="Plus"
        @click="router.push({ name: 'libro-de-ventas.documentos.nuevo' })"
      >
        {{ ventana.registrarAMano }}
      </BotonBase>
    </EncabezadoPagina>
    <p
      id="ayuda-de-importar"
      v-permiso="'libro-de-ventas.documentos.importar'"
      class="-mt-3 mb-4 text-sm text-tierra-600 dark:text-tierra-300"
    >
      {{ importar.ayuda }}
    </p>

    <AvisoDeVentaYaAnotada class="mb-4" />
    <PestanasDeLaBandeja v-model="pestana" />
    <PanelDeLaBandeja :key="`${pestana}-${recarga}`" :estado="pestana" />

    <VentanaDeImportarDeLaSat
      :abierta="importacion.abierta.value"
      :archivo="importacion.archivo.value"
      :resultado="importacion.resultado.value"
      :error-del-archivo="importacion.errorDelArchivo.value"
      :enviando="importacion.enviando.value"
      @elegir="importacion.elegir"
      @cargar="importacion.cargar"
      @cerrar="importacion.cerrar"
    />
  </div>
</template>
