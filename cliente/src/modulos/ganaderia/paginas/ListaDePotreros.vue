<script setup lang="ts">
import { Fence, Pencil } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDePotrero from '../componentes/potreros/VentanaDePotrero.vue';
import { detallesDePotrero, estaLleno } from '../composables/potreros/detalles-de-potrero';
import { usarPotreros } from '../composables/potreros/usar-potreros';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.potreros;
const p = usarPotreros();
const { edicion } = p;
const PERMISOS_DE_EXCEL = { exportar: 'ganaderia.potreros.exportar' };
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_EXCEL" nombre="potreros" @exportar="p.intercambio.exportar" />
    </EncabezadoPagina>

    <div v-if="p.hayPotreros.value" class="mb-4 max-w-xs">
      <CampoSelector v-model="p.fincaElegida.value" etiqueta="Finca" :opciones="p.fincas.value" />
    </div>

    <p v-if="p.cargando.value && !p.hayPotreros.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!p.registros.value.length"
      :icono="Fence"
      :titulo="
        p.demas.value
          ? 'Ninguna parcela de pastoreo'
          : p.hayPotreros.value
            ? 'Esa finca no tiene potreros'
            : 'Todavía no hay potreros'
      "
      descripcion="Los potreros son parcelas de pastoreo: se crean en Parcelas y aquí se anota su pasto, su agua y su capacidad."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
      <li v-for="potrero in p.registros.value" :key="potrero.parcelaId">
        <TarjetaDeRegistro
          :titulo="potrero.nombre"
          :detalles="detallesDePotrero(potrero)"
          permiso="ganaderia.potreros.editar"
          :inactivo="!potrero.activo"
          :insignia="estaLleno(potrero) ? 'Sobre la capacidad' : undefined"
          sin-editar
        >
          <template #acciones-extra>
            <span v-permiso="'ganaderia.potreros.editar'" class="contents">
              <BotonBase variante="fantasma" pequeno :icono="Pencil" @click="p.abrir(potrero)">Editar</BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <div v-if="p.demas.value" class="mt-4 flex justify-center">
      <BotonBase variante="secundario" :aria-expanded="p.verDemas.value" @click="p.verDemas.value = !p.verDemas.value">
        {{ p.verDemas.value ? 'Ocultar las demás parcelas' : `Ver las demás parcelas (${p.demas.value})` }}
      </BotonBase>
    </div>

    <VentanaDePotrero
      v-model="edicion"
      :errores="p.errores.value"
      :enviando="p.enviando.value"
      @cerrar="edicion.abierta = false"
      @guardar="p.guardar"
    />
  </div>
</template>
