import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  apiCargaInicialDeCultivos as api,
  type SaldoGuardado,
  type SaldoInicialDelCiclo,
} from '../../servicios/carga-inicial.api';
import { apiRubros } from '../../servicios/rubros.api';
import {
  datosDeSaldo,
  EDICION_DE_SALDO_CERRADA,
  faltaParaGuardar,
  renglonesDeEdicion,
  resumenDeGuardado,
  seOfreceElSaldo,
  totalEscrito,
  type EdicionDeSaldo,
} from './edicion-de-saldo';
import { usarComprasYaContadas } from '../ya-contado/usar-compras-ya-contadas';

interface Contexto {
  cicloId: string;
  nombre: () => string;
  lectura: Readonly<Ref<SaldoInicialDelCiclo | null>>;
  recargar: () => Promise<void>;
}

/** La ventana recién abierta: la fecha propuesta y un renglón por rubro, con lo que ya estaba anotado. */
async function edicionNueva(modo: EdicionDeSaldo['modo'], lectura: SaldoInicialDelCiclo): Promise<EdicionDeSaldo> {
  const renglones = renglonesDeEdicion(await apiRubros.listar(), lectura.saldo);
  const fechaDeCorte = lectura.saldo?.fechaDeCorte ?? lectura.corteEsperado ?? '';
  return { abierta: true, modo, fechaDeCorte, renglones, motivo: '' };
}

function mandar(cicloId: string, edicion: EdicionDeSaldo) {
  const datos = datosDeSaldo(edicion);
  if (edicion.modo === 'cargar') return api.cargar(cicloId, datos);
  return api.corregir(cicloId, { ...datos, motivo: edicion.motivo.trim() });
}

/** Antes de guardar se dice qué va a quedar anotado. */
const confirmarGuardado = (edicion: EdicionDeSaldo, ciclo: string) =>
  usarAvisos().confirmar({
    titulo: 'Revise antes de guardar',
    mensaje: resumenDeGuardado(edicion, ciclo),
    textoConfirmar: 'Guardar',
  });

/** Anotar lo ya gastado o corregirlo: la ventana, lo que falta, la confirmación y los avisos que responde. */
function usarGuardado({ cicloId, nombre, lectura, recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeSaldo>({ ...EDICION_DE_SALDO_CERRADA });
  const avisosDelGuardado = ref<SaldoGuardado['avisos']>([]);

  async function abrir(modo: EdicionDeSaldo['modo']): Promise<void> {
    errores.value = {};
    if (!lectura.value) return;
    await edicionNueva(modo, lectura.value)
      .then((nueva) => (edicion.value = nueva))
      .catch((error: Error) => avisos.error(error.message));
  }

  async function guardar(): Promise<void> {
    const falta = faltaParaGuardar(edicion.value, lectura.value?.fechaDeInicio ?? null);
    if (falta) return void (errores.value = { general: falta });
    const guardado = async () => (avisosDelGuardado.value = (await mandar(cicloId, edicion.value)).avisos);
    if (!(await confirmarGuardado(edicion.value, nombre())) || !(await enviar(guardado))) return;
    avisos.exito(`Quedó anotado lo ya gastado: ${formatearMonto(totalEscrito(edicion.value.renglones))}.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, avisosDelGuardado, abrir, guardar };
}

/** Quitar lo anotado, con su motivo. */
function usarQuitado({ cicloId, nombre, recargar }: Contexto, alQuitar: () => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, motivo: '' });

  function abrir(): void {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    if (!(await enviar(() => api.quitar(cicloId, edicion.value.motivo.trim())))) return;
    avisos.exito(`Se quitó lo ya gastado de «${nombre()}».`);
    edicion.value.abierta = false;
    alQuitar();
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/**
 * «Ya gastado»: el costo de una siembra en marcha al empezar a usar el sistema. Solo para quien puede cargarlo y ver
 * costos; para los demás es `null` y la ficha no lo pide.
 */
export function usarSaldoInicial(entrada: { cicloId: string; nombre: () => string; recargar: () => Promise<void> }) {
  const { puede } = usarSesion();
  if (!puede('cultivos.costos.ver') || !puede('cultivos.ciclos.cargar-saldo-inicial')) return null;
  const { cicloId, nombre } = entrada;
  const { datos, cargando, cargar } = usarCarga<SaldoInicialDelCiclo | null>(
    () => api.saldo(cicloId),
    null,
    'No se pudo cargar lo ya gastado.',
  );
  const recargar = async () => void (await Promise.all([cargar(), entrada.recargar()]));
  const contexto = { cicloId, nombre, lectura: datos, recargar };
  const guardado = usarGuardado(contexto);
  return {
    lectura: datos,
    cargando,
    ofrecido: computed(() => seOfreceElSaldo(datos.value)),
    refrescar: cargar,
    guardado,
    contadas: usarComprasYaContadas(() => ({ cicloId })),
    quitado: usarQuitado(contexto, () => (guardado.avisosDelGuardado.value = [])),
  };
}

export type SaldoInicial = NonNullable<ReturnType<typeof usarSaldoInicial>>;
