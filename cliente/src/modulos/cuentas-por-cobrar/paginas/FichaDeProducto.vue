<script setup lang="ts">
import { Link, Pencil, Trash2 } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import VentanaDeVincularArticulo from '../componentes/productos/VentanaDeVincularArticulo.vue';
import { detallesCompletosDeProducto } from '../composables/productos/detalles-de-producto';
import { usarFichaDeProducto } from '../composables/productos/usar-ficha-de-producto';
import { usarVincularArticulo } from '../composables/productos/usar-vincular-articulo';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const props = defineProps<{ productoId: string }>();

const conReceta = usarSesion().moduloActivo('produccion');
const ventana = VENTANAS_CUENTAS_POR_COBRAR.productos;
const { registro, cargando, fallo, cargar, editar, eliminar } = usarFichaDeProducto(props.productoId);
const vinculo = usarVincularArticulo(registro);
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'cuentas-por-cobrar.productos' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="String(registro.nombre)" descripcion="Producto" :volver="volver">
      <InsigniaBase v-if="!registro.activo" tono="rojo">Inactivo</InsigniaBase>
      <BotonBase
        v-if="vinculo.disponible.value"
        v-permiso="'cuentas-por-cobrar.productos.editar'"
        :icono="Link"
        @click="vinculo.abrir"
      >
        Vincular a un artículo
      </BotonBase>
      <BotonBase
        v-permiso="'cuentas-por-cobrar.productos.editar'"
        variante="secundario"
        :icono="Pencil"
        @click="editar"
      >
        Editar
      </BotonBase>
      <BotonBase
        v-permiso="'cuentas-por-cobrar.productos.eliminar'"
        variante="peligro"
        :icono="Trash2"
        @click="eliminar(registro)"
      >
        Eliminar
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesCompletosDeProducto(registro, conReceta)" />
    <VentanaDeVincularArticulo
      :abierta="vinculo.abierta.value"
      :producto="registro.nombre"
      :opciones="vinculo.opciones.value"
      :enviando="vinculo.enviando.value"
      :errores="vinculo.errores.value"
      @vincular="vinculo.vincular"
      @cerrar="vinculo.abierta.value = false"
    />
    <TarjetaBase v-if="registro.componentes.length">
      <h2 class="mb-2 font-semibold">Componentes del combo</h2>
      <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
        <li
          v-for="componente in registro.componentes"
          :key="componente.productoId"
          class="flex justify-between gap-3 py-2"
        >
          <span class="min-w-0 break-words">{{ componente.productoNombre }}</span>
          <span class="shrink-0 tabular-nums">× {{ componente.cantidad }}</span>
        </li>
      </ul>
    </TarjetaBase>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <div v-else-if="fallo" class="space-y-4">
    <EncabezadoPagina titulo="Producto" :volver="volver" />
    <TarjetaBase>
      <p role="alert" class="mb-3 text-sm">No se pudo cargar el producto. Revise la conexión y vuelva a intentarlo.</p>
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </TarjetaBase>
  </div>
  <FichaNoEncontrada v-else titulo="Producto" :volver="volver" />
</template>
