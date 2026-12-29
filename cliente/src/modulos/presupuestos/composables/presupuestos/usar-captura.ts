import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos, type DatosRenglon, type Renglon } from '../../servicios/presupuestos.api';
import { capturaNueva, claveDeEnvio, faltantesDe, renglonesDeCaptura, type Captura } from './captura';
import { alRecargarLinea, lineaCargada, type LineaCargada } from './linea-en-cambio';
import type { Fila } from './filas';
import type { Guardados } from './usar-guardados';

interface Contexto {
  presupuestoId: string;
  meses: Ref<string[]>;
  renglones: Ref<Renglon[]>;
  guardados: Guardados;
  recargar: () => Promise<void>;
  /** `false` si lo de la pantalla puede estar viejo y no se pudo volver a leer. */
  alDia: () => Promise<boolean>;
}

const hecho = (cuantos: number, cambio: boolean) =>
  `${cambio ? 'Cambiado' : 'Anotado'} en ${cuantos === 1 ? 'un mes' : `${cuantos} meses`}.`;

/** Carga una línea en el formulario para cambiarla y la vigila: si la corrigen en la cuadrícula, no queda vieja. */
function usarLineaEnCambio(captura: Ref<Captura>, { meses, renglones }: Contexto) {
  const avisos = usarAvisos();
  let cargada: LineaCargada | null = null;
  const poner = (linea: LineaCargada) => {
    cargada = linea;
    captura.value = { ...linea.captura };
  };
  function cambiar(fila: Fila): boolean {
    const linea = lineaCargada(fila, meses.value);
    if (!linea) avisos.error('Esta línea tiene meses distintos: cambie cada mes en su casilla.');
    else poner(linea);
    return !!linea;
  }
  watch(renglones, (nuevos) => {
    if (!cargada || !captura.value.reemplaza.length) return;
    const resultado = alRecargarLinea(cargada, captura.value, { renglones: nuevos, meses: meses.value });
    if (resultado === 'igual') return;
    if (resultado !== 'perdida') return poner(resultado);
    captura.value = capturaNueva(meses.value, captura.value.frecuencia);
    avisos.error('La línea que estaba cambiando se modificó en la cuadrícula: toque su lápiz para cambiarla.');
  });
  return cambiar;
}

/** Avisa lo anotado y deja el formulario listo para lo siguiente. */
function usarGuardadoHecho(limpiar: () => void) {
  const avisos = usarAvisos();
  return (mensaje: string) => {
    avisos.exito(mensaje);
    limpiar();
  };
}

/** Envía el lote con su clave: repetirlo tras perder la respuesta no lo agrega dos veces. */
function usarEnvio(presupuestoId: string) {
  const { errores, enviar } = usarFormulario();
  const clave = claveDeEnvio();
  async function mandar(agregar: DatosRenglon[], quitar: string[]): Promise<boolean> {
    const lote = { agregar, quitar, claveDeIdempotencia: clave.para({ agregar, quitar }) };
    const bien = await enviar(() => apiPresupuestos.lote(presupuestoId, lote));
    if (bien) clave.olvidar();
    return bien;
  }
  return { errores, mandar };
}

/** Manda lo del formulario; espera su turno tras los guardados pendientes. */
function usarAnotacion(captura: Ref<Captura>, contexto: Contexto, limpiar: () => void) {
  const { presupuestoId, meses, guardados, recargar, alDia } = contexto;
  const { errores, mandar } = usarEnvio(presupuestoId);
  const enviando = ref(false);
  const alGuardar = usarGuardadoHecho(limpiar);

  async function anotar(): Promise<boolean> {
    const agregar = renglonesDeCaptura(captura.value, meses.value);
    const quitar = captura.value.reemplaza;
    const bien = await mandar(agregar, quitar);
    if (bien) alGuardar(hecho(agregar.length, quitar.length > 0));
    // Aun si falló: pudo haber entrado y perderse la respuesta, y así se ve antes de repetirlo.
    await recargar();
    return bien;
  }

  async function guardar(): Promise<void> {
    if (enviando.value) return;
    const faltantes = faltantesDe(captura.value, meses.value);
    if (Object.keys(faltantes).length) return void (errores.value = faltantes);
    const pedida = captura.value.reemplaza;
    enviando.value = true;
    // Si mientras esperaba cambió la línea, lo pedido ya no vale.
    await guardados.encolar(async () => (await alDia()) && captura.value.reemplaza === pedida && anotar());
    enviando.value = false;
  }

  return { enviando, errores, guardar };
}

/** El formulario «Agregar»: se escribe una vez y quedan los renglones de cada mes. */
export function usarCaptura(contexto: Contexto) {
  const { meses } = contexto;
  const captura = ref<Captura>(capturaNueva(meses.value));
  // Cada recarga entrega otro arreglo: solo se empieza de nuevo si los meses son otros.
  watch(
    () => meses.value.join(),
    () => (captura.value = capturaNueva(meses.value, captura.value.frecuencia)),
  );
  const limpiar = () => (captura.value = capturaNueva(meses.value, captura.value.frecuencia));
  const anotacion = usarAnotacion(captura, contexto, limpiar);
  const cancelar = () => {
    anotacion.errores.value = {};
    limpiar();
  };

  const cambiando = computed(() => captura.value.reemplaza.length > 0);
  const cambiar = usarLineaEnCambio(captura, contexto);
  return { captura, cambiando, ...anotacion, cambiar, cancelar };
}
