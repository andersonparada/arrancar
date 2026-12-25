<script setup lang="ts">
import { CloudOff, Pencil } from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import DuenosDeLaEmpresa from '@/modulos/core/componentes/DuenosDeLaEmpresa.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import SeccionesEnLaFicha from '@/modulos/core/componentes/SeccionesEnLaFicha.vue';
import VentanaDeEmpresa from '../componentes/VentanaDeEmpresa.vue';
import { AYUDA_EMPRESAS } from '../ayuda';
import { usarFichaDeEmpresa } from '../composables/usar-ficha-de-empresa';

const props = defineProps<{ empresaId: string }>();
/** `editar=1` abre la ventana de edición; `editar=carga` además lleva al botón de cerrar la carga inicial. */
const { editar } = useRoute().query;
const ficha = usarFichaDeEmpresa(props.empresaId, {
  editarAlLlegar: editar === '1' || editar === 'carga',
  cerrarAlLlegar: editar === 'carga',
});
const { empresa, estado, detalles, edicion, enviando, errores } = ficha;
const { abrir, guardar, cargaInicial, recargarLista, irAlCierre } = ficha;
const volver = { texto: 'Empresas', ruta: '/empresas' };
</script>

<template>
  <div v-if="empresa" class="space-y-4">
    <EncabezadoPagina
      :titulo="empresa.nombre"
      descripcion="Datos de la empresa"
      :volver="volver"
      :ayuda="AYUDA_EMPRESAS.ficha"
    >
      <InsigniaBase v-if="!empresa.activa" tono="rojo">Desactivada</InsigniaBase>
      <BotonBase v-permiso="'empresas.editar'" variante="secundario" :icono="Pencil" @click="abrir(empresa)">
        Editar
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detalles" />
    <DuenosDeLaEmpresa :empresa-id="empresa.id" />
    <SeccionesEnLaFicha en="empresa" :registro-id="empresa.id" />

    <VentanaDeEmpresa
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :carga-inicial="cargaInicial"
      :ir-al-cierre="irAlCierre"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </div>
  <p v-else-if="estado === 'cargando'" class="text-sm text-tierra-500" role="status">Cargando la empresa…</p>
  <div v-else-if="estado === 'fallo'" class="space-y-4">
    <EncabezadoPagina titulo="Empresa" :volver="volver" :ayuda="AYUDA_EMPRESAS.ficha" />
    <EstadoVacio
      :icono="CloudOff"
      titulo="No se pudo cargar la empresa"
      descripcion="Revise su conexión e intente de nuevo."
    >
      <BotonBase variante="secundario" @click="recargarLista()">Reintentar</BotonBase>
    </EstadoVacio>
  </div>
  <FichaNoEncontrada v-else titulo="Empresa" :volver="volver" />
</template>
