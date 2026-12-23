<script setup lang="ts">
import { Ban, HandCoins, Undo2 } from 'lucide-vue-next';
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import BotonesDeDocumento from '@/modulos/core/componentes/archivos/BotonesDeDocumento.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import EnlaceDeDatosFiscales from '../componentes/castigos/EnlaceDeDatosFiscales.vue';
import ListaDeRecuperaciones from '../componentes/castigos/ListaDeRecuperaciones.vue';
import VentanasDelCastigo from '../componentes/castigos/VentanasDelCastigo.vue';
import AvisosDelCobro from '../componentes/cobros/AvisosDelCobro.vue';
import {
  detallesDeLaFicha,
  motivoDeNoAnularCastigo,
  sePuedeRecuperar,
  tituloDeCastigo,
} from '../composables/castigos/fichas-de-castigo';
import { usarFichaDeCastigo } from '../composables/castigos/usar-ficha-de-castigo';
import { usarPuedeCobrar } from '../composables/cobros/usar-puede-cobrar';
import { VENTANAS_DE_CASTIGOS as TEXTOS } from '../textos-de-castigos';

/** Un castigo: qué se dio por incobrable, su respaldo, lo recuperado y sus acciones. */
const props = defineProps<{ id: string }>();
const router = useRouter();
const pantalla = usarFichaDeCastigo(() => props.id);
const puedeCobrar = usarPuedeCobrar();
const { datos: castigo, cargando, permisos, archivo } = pantalla;
const volver = { texto: TEXTOS.titulo, ruta: { name: 'cuentas-por-cobrar.castigos' } };
const noAnulable = computed(() => (castigo.value ? motivoDeNoAnularCastigo(castigo.value) : null));
const cobrar = () =>
  router.push({ name: 'cuentas-por-cobrar.cobros.nuevo', query: { clienteId: castigo.value!.clienteId } });
</script>

<template>
  <div v-if="castigo" class="space-y-6">
    <EncabezadoPagina :titulo="tituloDeCastigo(castigo)" :descripcion="castigo.clienteNombre" :volver="volver">
      <InsigniaBase v-if="castigo.estado === 'anulado'" class="self-center" tono="rojo">Anulado</InsigniaBase>
      <BotonBase
        v-if="permisos.recuperar.value && sePuedeRecuperar(castigo)"
        :icono="Undo2"
        @click="pantalla.recuperar.abrir()"
      >
        {{ TEXTOS.recuperar }}
      </BotonBase>
      <BotonBase
        v-if="puedeCobrar && castigo.estado === 'vigente' && Number(castigo.recuperado) > 0"
        variante="secundario"
        :icono="HandCoins"
        @click="cobrar"
      >
        Cobrar
      </BotonBase>
      <BotonBase
        v-if="permisos.anular.value && castigo.estado === 'vigente'"
        variante="secundario"
        :icono="Ban"
        :deshabilitado="!!noAnulable"
        @click="pantalla.anular.abrir()"
      >
        {{ TEXTOS.anular }}
      </BotonBase>
    </EncabezadoPagina>
    <p v-if="permisos.anular.value && castigo.estado === 'vigente' && noAnulable" class="text-sm text-tierra-500">
      {{ noAnulable }}
    </p>
    <AvisosDelCobro :avisos="castigo.avisos" />
    <EnlaceDeDatosFiscales :avisos="castigo.avisos" />
    <DatosDelRegistro :detalles="detallesDeLaFicha(castigo)" />
    <RouterLink
      v-permiso="'cuentas-por-cobrar.documentos.ver'"
      :to="{ name: 'cuentas-por-cobrar.documentos.ficha', params: { documentoId: castigo.cargoId } }"
      class="inline-block rounded text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
    >
      Ver el documento {{ castigo.documento }}
    </RouterLink>
    <BotonesDeDocumento
      nombre="el respaldo"
      :tiene="castigo.tieneArchivo"
      :direccion="pantalla.direccionDelArchivo(castigo.id)"
      permiso="cuentas-por-cobrar.castigos.crear"
      :puede-subir="permisos.crear.value && castigo.estado === 'vigente'"
      :enviando="archivo.enCurso.value === castigo.id"
      @subir="archivo.subir(castigo.id, $event)"
    />
    <section v-if="castigo.recuperaciones.length > 0" aria-labelledby="recuperaciones">
      <h2 id="recuperaciones" class="mb-2 text-sm font-semibold">Recuperaciones</h2>
      <ListaDeRecuperaciones
        :recuperaciones="castigo.recuperaciones"
        :puede-anular="permisos.anular.value"
        @anular="pantalla.anularRecuperacion.pedir"
      />
    </section>
    <VentanasDelCastigo :pantalla="pantalla" :castigo="castigo" />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else class="text-sm text-red-700 dark:text-red-400" role="alert">
    No se pudo cargar el castigo. Vuelva a la lista e intente de nuevo.
  </p>
</template>
