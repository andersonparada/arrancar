<script setup lang="ts">
import { Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import ProductosDelCultivo from '../componentes/productos/ProductosDelCultivo.vue';
import VentanaDeProductos from '../componentes/productos/VentanaDeProductos.vue';
import VariedadesDelCultivo from '../componentes/variedades/VariedadesDelCultivo.vue';
import VentanaDeVariedad from '../componentes/variedades/VentanaDeVariedad.vue';
import VentanaDeCultivo from '../componentes/cultivos/VentanaDeCultivo.vue';
import { detallesDeCultivo } from '../composables/cultivos/detalles-de-cultivo';
import { usarFichaDeCultivo } from '../composables/cultivos/usar-ficha-de-cultivo';
import { VENTANAS_CULTIVOS } from '../textos';

const props = defineProps<{ cultivoId: string }>();
const { cultivo, cargando, fallo, eliminar, ventana, variedades, productos } = usarFichaDeCultivo(props.cultivoId);
const volver = { texto: `Volver a ${VENTANAS_CULTIVOS.cultivos.titulo}`, ruta: { name: 'cultivos.cultivos' } };
</script>

<template>
  <div v-if="cultivo" class="space-y-4">
    <EncabezadoPagina :titulo="cultivo.nombre" :descripcion="VENTANAS_CULTIVOS.cultivos.descripcion" :volver="volver">
      <InsigniaBase v-if="!cultivo.activo" tono="rojo">Inactivo</InsigniaBase>
      <BotonBase
        v-permiso="'cultivos.cultivos.editar'"
        variante="secundario"
        :icono="Pencil"
        @click="ventana.abrir(cultivo)"
      >
        Editar
      </BotonBase>
      <BotonBase v-permiso="'cultivos.cultivos.eliminar'" variante="fantasma" :icono="Trash2" @click="eliminar">
        Eliminar
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesDeCultivo(cultivo)" />
    <VariedadesDelCultivo
      :variedades="variedades.variedades.value"
      :cargando="variedades.cargando.value"
      @nueva="variedades.abrir()"
      @editar="variedades.abrir"
      @eliminar="variedades.eliminar"
      @exportar="variedades.intercambio.exportar"
      @importar="variedades.intercambio.abrir"
    />
    <ProductosDelCultivo
      :productos="productos.productos.value"
      :cargando="productos.cargando.value"
      @editar="productos.abrir"
      @exportar="productos.intercambio.exportar"
      @importar="productos.intercambio.abrir"
    />

    <VentanaDeCultivo
      v-model="ventana.edicion.value"
      :errores="ventana.errores.value"
      :enviando="ventana.enviando.value"
      @cerrar="ventana.edicion.value.abierta = false"
      @guardar="ventana.guardar"
    />
    <VentanaDeVariedad
      v-model="variedades.edicion.value"
      :errores="variedades.errores.value"
      :enviando="variedades.enviando.value"
      @cerrar="variedades.edicion.value.abierta = false"
      @guardar="variedades.guardar"
    />
    <VentanaDeProductos
      v-model="productos.edicion.value"
      :errores="productos.errores.value"
      :enviando="productos.enviando.value"
      :articulos="productos.referencias.value.articulos"
      :destinos="productos.referencias.value.destinos"
      :sin-permiso-de-articulos="productos.sinPermisoDeArticulos"
      :aviso="productos.aviso.value"
      @cerrar="productos.edicion.value.abierta = false"
      @guardar="productos.guardar"
      @agregar="productos.agregar"
      @quitar="productos.quitar"
      @papel="productos.cambiarPapel"
    />
    <VentanaDeImportacion
      :estado="variedades.intercambio.estado"
      titulo="Importar variedades"
      @elegir="variedades.intercambio.elegir"
      @plantilla="variedades.intercambio.bajarPlantilla"
      @importar="variedades.intercambio.importar"
      @cerrar="variedades.intercambio.cerrar"
    />
    <VentanaDeImportacion
      :estado="productos.intercambio.estado"
      titulo="Importar productos de cultivos"
      @elegir="productos.intercambio.elegir"
      @plantilla="productos.intercambio.bajarPlantilla"
      @importar="productos.intercambio.importar"
      @cerrar="productos.intercambio.cerrar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="fallo" :titulo="VENTANAS_CULTIVOS.cultivos.titulo" :volver="volver" />
</template>
