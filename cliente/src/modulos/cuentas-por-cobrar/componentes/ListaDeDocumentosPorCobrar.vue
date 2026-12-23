<script setup lang="ts">
import { FileClock, KeyRound } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { sePuedeCastigar } from '../composables/castigos/edicion-de-castigo';
import type { usarContrasenaDelCliente } from '../composables/usar-contrasena-del-cliente';
import type { usarListaDeDocumentos } from '../composables/usar-lista-de-documentos';
import BarraDeSeleccion from './BarraDeSeleccion.vue';
import FiltrosDeDocumentosPorCobrar from './FiltrosDeDocumentosPorCobrar.vue';
import PaginacionDeLista from './PaginacionDeLista.vue';
import TarjetaDeDocumentoPorCobrar from './TarjetaDeDocumentoPorCobrar.vue';
import VentanaDeContrasena from './VentanaDeContrasena.vue';

/** Filtros, tarjetas, paginación y la anotación de contraseñas en lote; la usan «Por cobrar» y el estado de cuenta. */
const props = defineProps<{
  lista: ReturnType<typeof usarListaDeDocumentos>;
  contrasena: ReturnType<typeof usarContrasenaDelCliente>;
  puedeAnotar: boolean;
  mostrarCliente: boolean;
  puedeCastigar?: boolean;
}>();
const emit = defineEmits<{ castigar: [documentoId: string] }>();
const { lista, contrasena } = props;
</script>

<template>
  <FiltrosDeDocumentosPorCobrar v-model="lista.filtros" @quitar="lista.quitarFiltros" />
  <p v-if="lista.cargando.value && lista.documentos.value.length === 0" class="text-sm text-tierra-500" role="status">
    Cargando…
  </p>
  <EstadoVacio
    v-else-if="lista.documentos.value.length === 0"
    :icono="FileClock"
    :titulo="lista.fallo.value ? 'No se pudo cargar la lista' : 'No hay documentos con estos filtros'"
    :descripcion="
      lista.fallo.value
        ? 'Revise la conexión e intente de nuevo.'
        : 'Pruebe quitando «Solo con saldo» o escogiendo «Todos» en Estado para ver también lo anulado.'
    "
  >
    <BotonBase v-if="lista.fallo.value" variante="secundario" @click="lista.recargar">Reintentar</BotonBase>
    <BotonBase v-else variante="secundario" @click="lista.quitarFiltros">Volver a lo habitual</BotonBase>
  </EstadoVacio>
  <template v-else>
    <ul
      class="grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3"
      :class="{ 'opacity-60': lista.cargando.value }"
      :aria-busy="lista.cargando.value"
    >
      <li v-for="documento in lista.documentos.value" :key="documento.id">
        <TarjetaDeDocumentoPorCobrar
          :documento="documento"
          :puede-marcar="puedeAnotar && contrasena.puedeMarcar(documento)"
          :marcado="contrasena.seleccion.value.includes(documento.id)"
          :motivo-sin-casilla="puedeAnotar ? contrasena.motivoSinCasilla(documento) : null"
          :mostrar-cliente="mostrarCliente"
          :puede-castigar="puedeCastigar && sePuedeCastigar(documento)"
          @alternar="contrasena.alternar(documento.id)"
          @castigar="emit('castigar', documento.id)"
        />
      </li>
    </ul>
    <PaginacionDeLista
      v-model="lista.pagina.value"
      :paginas="lista.paginas.value"
      :limite="lista.limite"
      :total="lista.total.value"
    />
    <BarraDeSeleccion
      v-if="puedeAnotar"
      :cantidad="contrasena.seleccion.value.length"
      accion="Anotar contraseña"
      :icono="KeyRound"
      invitacion="Marque las facturas que cubre la contraseña del cliente."
      @accion="contrasena.abrir"
      @limpiar="contrasena.limpiar"
    />
  </template>
  <VentanaDeContrasena
    v-model="contrasena.edicion"
    :resumen="contrasena.resumen.value"
    :errores="contrasena.errores.value"
    :enviando="contrasena.enviando.value"
    @cerrar="contrasena.cerrar"
    @guardar="contrasena.guardar"
  />
</template>
