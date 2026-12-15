import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  apiCargosDeDepreciacion,
  type CargoDeDepreciacion,
  type PropuestaDeCargos,
} from '../../servicios/cargos-de-depreciacion.api';
import { opcionesDeRubros } from '../asignaciones/opciones-de-asignacion';
import { opcionesDeLocalidades } from '../siembra/opciones-de-siembra';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { resumenAntesDeCargar } from './detalles-de-cargo';
import {
  CARGOS_CERRADOS,
  cargosNuevos,
  datosDeCargos,
  faltaParaCargar,
  type EdicionDeCargos,
} from './edicion-de-cargos';
import { opcionesDeCiclosDeLaLocalidad } from './opciones-de-cargo';
import { usarPropuestaDeCargos } from './usar-propuesta-de-cargos';

/** Dice qué se cargó y repite los avisos del servidor (p. ej. la fecha que pasó a un período abierto). */
function avisarCargos(avisos: ReturnType<typeof usarAvisos>, cargos: CargoDeDepreciacion[]): void {
  const total = cargos.reduce((suma, cargo) => suma + Math.round(Number(cargo.monto) * 100), 0);
  avisos.exito(`Depreciación cargada: ${formatearMonto((total / 100).toFixed(2))} en ${cargos.length} activo(s).`);
  const mensajes = new Set(cargos.flatMap((cargo) => cargo.avisos.map(({ mensaje }) => mensaje)));
  for (const mensaje of mensajes) avisos.info(mensaje);
}

/** Lo que se puede elegir en la ventana; por nombre. */
function usarOpcionesDeCarga(edicion: { value: EdicionDeCargos }) {
  const catalogos = usarCatalogosDeCultivos();
  return {
    opcionesDeLocalidad: computed(() => opcionesDeLocalidades(catalogos.value.localidades)),
    opcionesDeRubro: computed(() => opcionesDeRubros(catalogos.value.rubros)),
    opcionesDeCiclo: computed(() =>
      opcionesDeCiclosDeLaLocalidad(catalogos.value.ciclosParaLabor, edicion.value.localidadId),
    ),
  };
}

/** Lo que la ventana de cargar tiene a la vista. */
interface EstadoDeLaCarga {
  edicion: Ref<EdicionDeCargos>;
  propuesta: Ref<PropuestaDeCargos | null>;
  falta: Ref<string | null>;
}

/** Abrir la ventana y guardar: si sale bien, la cierra, avisa y recarga la lista. Recuerda la última localidad. */
function usarGuardadoDeCargos(estado: EstadoDeLaCarga, recargar: () => Promise<void>) {
  const { edicion, propuesta, falta } = estado;
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const recordada = { localidadId: null as string | null };

  const abrir = (): void => {
    errores.value = {};
    edicion.value = cargosNuevos(recordada.localidadId);
  };

  async function guardar(): Promise<void> {
    if (falta.value || !propuesta.value) return;
    const datos = datosDeCargos(edicion.value, propuesta.value);
    const hecho: { cargos: CargoDeDepreciacion[] } = { cargos: [] };
    if (!(await enviar(async () => (hecho.cargos = await apiCargosDeDepreciacion.cargar(datos))))) return;
    recordada.localidadId = datos.localidadId;
    edicion.value = { ...CARGOS_CERRADOS };
    avisarCargos(avisos, hecho.cargos);
    await recargar();
  }

  return { enviando, errores, abrir, guardar };
}

/**
 * La ventana de cargar la depreciación del mes: localidad y mes, lo que propone el servidor (activos marcables, con
 * monto, destino y rubro), lo que falta y el resumen de lo que va a pasar.
 */
export function usarCargaDeDepreciacion(recargar: () => Promise<void>) {
  const edicion = ref<EdicionDeCargos>({ ...CARGOS_CERRADOS });
  const { propuesta, calculando } = usarPropuestaDeCargos(edicion);
  const falta = computed(() => faltaParaCargar(edicion.value, propuesta.value));
  const resumen = computed(() =>
    propuesta.value && !falta.value ? resumenAntesDeCargar(edicion.value, propuesta.value) : '',
  );
  const guardado = usarGuardadoDeCargos({ edicion, propuesta, falta }, recargar);
  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, propuesta, calculando, falta, resumen, cerrar, ...guardado, ...usarOpcionesDeCarga(edicion) };
}
