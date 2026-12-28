<script setup lang="ts">
import { reactive } from 'vue';
import { Baby, Droplets, Hash, Milk, Stethoscope } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import SeccionDePendientes from '../componentes/reproduccion/SeccionDePendientes.vue';
import PendientesDeCerdas from '../componentes/reproduccion/PendientesDeCerdas.vue';
import CierreSugerido from '../componentes/cierre/CierreSugerido.vue';
import PendientesDeSalidas from '../componentes/salidas/PendientesDeSalidas.vue';
import VentanaDeArete from '../componentes/reproduccion/VentanaDeArete.vue';
import VentanasDeReproduccion from '../componentes/reproduccion/VentanasDeReproduccion.vue';
import { usarPendientes } from '../composables/reproduccion/usar-pendientes';
import { AYUDA_GANADERIA } from '../ayuda';
import { VENTANAS_GANADERIA } from '../textos';

/** Pendientes del hato: lo que toca palpar, secar, destetar o aretear, y los próximos partos, con la acción en la misma fila. */
const p = usarPendientes();
const sesion = usarSesion();
const [arete, cerdas] = [reactive(p.arete), reactive(p.cerdas)];
const ventana = VENTANAS_GANADERIA.pendientes;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="cerdas.conCerdos ? AYUDA_GANADERIA.cerdas : undefined"
    />
    <p v-if="p.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>

    <template v-if="sesion.puede('ganaderia.reproduccion.ver')">
      <SeccionDePendientes
        titulo="Por palpar"
        ayuda="Hembras servidas a las que ya toca confirmar la preñez."
        :filas="p.porPalpar.value"
        vacio="No hay hembras por palpar."
      >
        <template #acciones="{ fila }">
          <BotonBase v-permiso="'ganaderia.reproduccion.crear'" :icono="Stethoscope" pequeno @click="p.palpar(fila)">
            Palpar
          </BotonBase>
        </template>
      </SeccionDePendientes>

      <SeccionDePendientes
        titulo="Próximos partos"
        ayuda="Hembras preñadas, de la fecha probable más cercana a la más lejana."
        :filas="p.proximosPartos.value"
        vacio="No hay partos esperados."
      >
        <template #acciones="{ fila }">
          <BotonBase v-permiso="'ganaderia.reproduccion.crear'" :icono="Baby" pequeno @click="p.registrarParto(fila)">
            Registrar parto
          </BotonBase>
        </template>
      </SeccionDePendientes>

      <PendientesDeCerdas
        v-if="cerdas.conCerdos"
        :por-repetir-celo="cerdas.porRepetirCelo"
        :camadas="cerdas.camadas"
        :destetadas-sin-servir="cerdas.destetadasSinServir"
        @sigue-cargada="cerdas.sigueCargada"
        @servir="p.servir"
        @destetar="p.ventanas.desteteDeCamada.abrir($event.camada)"
      />

      <SeccionDePendientes
        titulo="Por secar"
        ayuda="Vacas preñadas en lactancia a las que ya toca secar."
        :filas="p.porSecar.value"
        vacio="No hay vacas por secar."
      >
        <template #acciones="{ fila }">
          <BotonBase v-permiso="'ganaderia.reproduccion.crear'" :icono="Droplets" pequeno @click="p.secar(fila)">
            Secar
          </BotonBase>
        </template>
      </SeccionDePendientes>

      <SeccionDePendientes
        titulo="Crías por destetar"
        ayuda="Crías a las que ya les toca el destete según su especie, la más atrasada primero."
        :filas="p.porDestetar.value"
        vacio="Ninguna cría está por destetar."
      >
        <template #acciones="{ fila }">
          <BotonBase v-permiso="'ganaderia.reproduccion.crear'" :icono="Milk" pequeno @click="p.destetar(fila)">
            Destetar
          </BotonBase>
        </template>
      </SeccionDePendientes>
    </template>

    <template v-if="sesion.puede('ganaderia.animales.ver')">
      <SeccionDePendientes
        titulo="Crías sin arete"
        ayuda="Crías a las que todavía no se les pone arete."
        :filas="p.sinArete.value"
        vacio="Todas las crías tienen arete."
      >
        <template #acciones="{ fila }">
          <BotonBase v-permiso="'ganaderia.animales.editar'" :icono="Hash" pequeno @click="p.ponerArete(fila)">
            Poner arete
          </BotonBase>
        </template>
      </SeccionDePendientes>
    </template>

    <PendientesDeSalidas />
    <CierreSugerido />
    <SeccionDePendientes
      v-if="sesion.puede('ganaderia.sanidad.ver')"
      titulo="En retiro"
      ayuda="Animales cuya leche no se entrega y cuya carne no se vende ni se consume todavía; primero los que antes salen."
      :filas="p.enRetiro.value"
      vacio="Ningún animal está en retiro."
    />

    <VentanasDeReproduccion :ventanas="p.ventanas" />
    <VentanaDeArete
      v-model="arete.edicion"
      :errores="arete.errores"
      :enviando="arete.enviando"
      @cerrar="arete.cerrar"
      @guardar="arete.guardar"
    />
  </div>
</template>
