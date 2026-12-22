<script setup lang="ts">
import { computed } from 'vue';
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  AYUDA_PARA_NO_DESCONTAR_DOS_VECES,
  sePuedeAbonar,
  textoDelAbono,
  type PermisosDeAbonos,
} from '../../composables/descuentos/abono-de-descuento';
import type { usarAbonos } from '../../composables/descuentos/usar-abonos';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';

/** Lo que la persona ha devuelto de un anticipo o una deuda: la lista, anular uno y registrar otro en efectivo. */
const props = defineProps<{ pantalla: ReturnType<typeof usarAbonos>; permisos: PermisosDeAbonos }>();
const { edicion, abonos, cargando, registro, anulacion, anulando, motivoDeAnulacion } = props.pantalla;

const descuento = computed(() => edicion.value.descuento);
const puedeAbonar = computed(() => (descuento.value ? sePuedeAbonar(descuento.value, props.permisos) : false));
const aviso = computed(() => {
  if (!descuento.value || puedeAbonar.value) return '';
  if (props.permisos.bancosActivo) return 'Con Bancos activo los abonos en efectivo no se registran aquí.';
  if (descuento.value.estado !== 'vigente') return 'El descuento ya no está vigente: no recibe más abonos.';
  return '';
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Abonos del descuento" ancha @cerrar="pantalla.cerrar">
    <div v-if="descuento" class="space-y-4">
      <p class="text-sm">
        <span class="font-semibold">{{ NOMBRES_DE_CLASE[descuento.clase] }}</span> de {{ edicion.persona }}
      </p>
      <dl class="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt class="text-xs text-tierra-500">Monto total</dt>
          <dd>{{ formatearMonto(descuento.montoTotal) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Abonado</dt>
          <dd>{{ formatearMonto(descuento.abonado) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Saldo</dt>
          <dd class="font-semibold">{{ formatearMonto(descuento.saldo) }}</dd>
        </div>
      </dl>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <p v-else-if="!abonos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        Todavía no hay abonos. Cuando la persona devuelva dinero en efectivo, regístrelo aquí: el saldo baja y se
        imprime una constancia que firma quien lo recibe.
      </p>
      <ul v-else class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700" aria-label="Abonos registrados">
        <li v-for="abono in abonos" :key="abono.id" class="space-y-2 py-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p :class="{ 'text-tierra-500 line-through': abono.estado === 'anulado' }">{{ textoDelAbono(abono) }}</p>
            <InsigniaBase v-if="abono.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
            <div v-else class="flex flex-wrap gap-1">
              <RouterLink
                :to="{
                  name: 'planilla.descuentos.constancia-de-abono',
                  params: { descuentoId: descuento.id, abonoId: abono.id },
                }"
                target="_blank"
                class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-campo-700 underline dark:text-campo-300"
              >
                <Printer class="size-3.5" aria-hidden="true" /> Constancia
              </RouterLink>
              <BotonBase
                v-if="permisos.abonar && anulando !== abono.id"
                variante="fantasma"
                pequeno
                @click="pantalla.empezarAnulacion(abono.id)"
                >Anular</BotonBase
              >
            </div>
          </div>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">
            {{
              abono.estado === 'anulado'
                ? `Anulado el ${formatearFecha(abono.fechaDeAnulacion)}: ${abono.motivoDeAnulacion}`
                : abono.motivo
            }}
          </p>
          <form
            v-if="anulando === abono.id"
            class="space-y-2 rounded-xl bg-tierra-50 p-3 dark:bg-tierra-800/60"
            @submit.prevent="pantalla.anular"
          >
            <p class="text-xs">El saldo vuelve a subir. Si este abono había terminado el descuento, se reabre.</p>
            <CampoTexto
              v-model="motivoDeAnulacion"
              etiqueta="Motivo de la anulación"
              requerido
              multilinea
              :longitud-maxima="300"
              ayuda="Mínimo 10 letras; queda en la auditoría."
              :error="anulacion.errores.value.motivo"
            />
            <div class="flex justify-end gap-2">
              <BotonBase variante="secundario" pequeno @click="pantalla.cancelarAnulacion">Cancelar</BotonBase>
              <BotonBase tipo="submit" variante="peligro" pequeno :cargando="anulacion.enviando.value"
                >Anular abono</BotonBase
              >
            </div>
          </form>
        </li>
      </ul>
      <p v-if="aviso" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">{{ aviso }}</p>
      <form
        v-if="puedeAbonar"
        id="form-abono"
        class="space-y-3 border-t border-tierra-200 pt-3 dark:border-tierra-700"
        @submit.prevent="pantalla.guardar"
      >
        <h3 class="text-sm font-semibold">Registrar un abono en efectivo</h3>
        <p class="rounded-xl bg-tierra-50 p-3 text-sm text-tierra-700 dark:bg-tierra-800/60 dark:text-tierra-200">
          {{ AYUDA_PARA_NO_DESCONTAR_DOS_VECES }}
        </p>
        <div class="grid gap-3 sm:grid-cols-2">
          <CampoTexto
            v-model="edicion.monto"
            etiqueta="Monto que devolvió"
            requerido
            modo-de-entrada="decimal"
            placeholder="0.00"
            :error="registro.errores.value.monto"
          />
          <CampoTexto
            v-model="edicion.fecha"
            etiqueta="Fecha"
            tipo="date"
            ayuda="Vacía: hoy."
            :error="registro.errores.value.fecha"
          />
        </div>
        <CampoTexto
          v-model="edicion.recibidoPor"
          etiqueta="Quién recibió el dinero"
          requerido
          :longitud-maxima="150"
          :error="registro.errores.value.recibidoPor"
        />
        <CampoTexto
          v-model="edicion.motivo"
          etiqueta="Motivo"
          requerido
          multilinea
          :longitud-maxima="300"
          :error="registro.errores.value.motivo"
        />
      </form>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
      <BotonBase v-if="puedeAbonar" tipo="submit" form="form-abono" :cargando="registro.enviando.value"
        >Revisar y registrar</BotonBase
      >
    </template>
  </VentanaModal>
</template>
