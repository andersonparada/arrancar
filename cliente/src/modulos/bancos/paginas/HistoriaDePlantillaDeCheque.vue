<script setup lang="ts">
import { FilePlus2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeVersion from '../componentes/plantillas-de-cheque/TarjetaDeVersion.vue';
import VentanaDeEstadoDePlantilla from '../componentes/plantillas-de-cheque/VentanaDeEstadoDePlantilla.vue';
import VentanaDePublicacion from '../componentes/plantillas-de-cheque/VentanaDePublicacion.vue';
import {
  tieneDeFabrica,
  usoDeLaBase,
  type AccionDeEstado,
} from '../composables/plantillas-de-cheque/historia-de-plantillas';
import { usarHistoriaDePlantilla } from '../composables/plantillas-de-cheque/usar-historia-de-plantilla';

/** La historia de una base de cheque de la instalación, con su uso por versión; desde aquí se publica una nueva. */
const props = defineProps<{ clave: string }>();
const { versiones, vigente, cargando, estado, publicacion } = usarHistoriaDePlantilla(props.clave);
const volver = { texto: 'Volver a las plantillas de cheque', ruta: { name: 'plataforma-plantillas-de-cheque' } };

function pedirEstado(accion: AccionDeEstado): void {
  const actual = vigente.value;
  if (actual) estado.abrir({ accion, clave: props.clave, nombre: actual.nombre, uso: usoDeLaBase(versiones.value) });
}
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="vigente?.nombre ?? clave"
      :descripcion="`Historia de la base «${clave}». Cada cambio es una versión más: las anteriores no se tocan.`"
      :volver="volver"
    >
      <template v-if="vigente">
        <BotonBase v-if="vigente.activa" :icono="FilePlus2" @click="publicacion.abrir(clave, vigente.numero)">
          Publicar versión nueva
        </BotonBase>
        <BotonBase v-if="tieneDeFabrica(clave)" variante="secundario" @click="pedirEstado('de-fabrica')">
          Volver a la de fábrica
        </BotonBase>
        <BotonBase variante="secundario" @click="pedirEstado(vigente.activa ? 'inactivar' : 'reactivar')">
          {{ vigente.activa ? 'Inactivar' : 'Reactivar' }}
        </BotonBase>
      </template>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!versiones.length"
      :icono="FilePlus2"
      titulo="Esta base no existe"
      descripcion="Vuelva a la lista y elija una de las bases que aparecen."
    />
    <ol v-else class="space-y-3">
      <li v-for="version in versiones" :key="version.numero">
        <TarjetaDeVersion :version="version" :vigente="version.numero === vigente?.numero" />
      </li>
    </ol>

    <VentanaDeEstadoDePlantilla
      v-if="estado.pedido"
      v-model:motivo="estado.motivo"
      :abierta="true"
      :accion="estado.pedido.accion"
      :resumen="estado.resumen()"
      :errores="estado.errores"
      :enviando="estado.enviando"
      @cerrar="estado.cerrar"
      @confirmar="estado.confirmar"
    />
    <VentanaDePublicacion
      v-model="publicacion.edicion.value"
      :errores="publicacion.errores.value"
      :problemas="publicacion.problemas.value"
      :enviando="publicacion.enviando.value"
      @cerrar="publicacion.cerrar"
      @guardar="publicacion.guardar"
    />
  </div>
</template>
