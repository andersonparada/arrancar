import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import {
  datosDelDescuento,
  datosParaCorregir,
  edicionComoOtroIgual,
  edicionDe,
  edicionNueva,
  erroresDeDescuento,
  type EdicionDeDescuento,
} from './edicion-de-descuento';

interface Contexto {
  /** La persona de la ficha, si se abre desde ahí: ya viene elegida. */
  trabajadorId: string | null;
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

const MENSAJE_DE_CORREGIR =
  'Se corrigen los datos del descuento desde la próxima planilla. Lo que ya se descontó se queda como está y el cambio queda en la auditoría con lo que había antes.';

/** Validar, confirmar si se corrige, enviar y avisar; devuelve si se guardó. */
function usarGuardado(edicion: Ref<EdicionDeDescuento>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<boolean> {
    errores.value = erroresDeDescuento(edicion.value);
    if (Object.keys(errores.value).length) {
      avisos.error('Revise los campos marcados.');
      return false;
    }
    const id = edicion.value.id;
    if (id && !(await avisos.confirmar({ titulo: 'Corregir descuento', mensaje: MENSAJE_DE_CORREGIR }))) return false;
    let advertencias: AvisoDePago[] | undefined;
    const enviado = await enviar(async () => {
      if (id) advertencias = (await apiDescuentos.corregir(id, datosParaCorregir(edicion.value))).advertencias;
      else advertencias = (await apiDescuentos.crear(datosDelDescuento(edicion.value))).advertencias;
    });
    if (!enviado) return false;
    avisos.exito(id ? 'Descuento corregido.' : 'Descuento registrado.');
    mostrarAdvertencias(avisos, advertencias);
    await recargar();
    return true;
  }

  return { enviando, errores, guardar };
}

/** Las formas de abrir la ventana: vacía (o con la persona de la ficha), con uno para corregir, o como «otro igual». */
function usarAperturas(edicion: Ref<EdicionDeDescuento>, contexto: Contexto, limpiarErrores: () => void) {
  const nueva = () => edicionNueva({ trabajadorId: contexto.trabajadorId, fecha: fechaDeHoy() });
  const nombreDe = (descuento: Descuento) => contexto.nombreDe(descuento.trabajadorId);
  return {
    abrir(descuento?: Descuento): void {
      limpiarErrores();
      edicion.value = descuento ? edicionDe(descuento, nombreDe(descuento)) : nueva();
    },
    abrirComoOtroIgual(descuento: Descuento): void {
      limpiarErrores();
      edicion.value = edicionComoOtroIgual(descuento, { nombre: nombreDe(descuento), fecha: fechaDeHoy() });
    },
  };
}

/**
 * La ventana para registrar o corregir un descuento. «Guardar y registrar otro» la deja vacía para seguir con el
 * siguiente; al corregir se confirma con lo que va a pasar.
 */
export function usarVentanaDeDescuento(contexto: Contexto) {
  const edicion = ref<EdicionDeDescuento>({ ...edicionNueva({ fecha: fechaDeHoy() }), abierta: false });
  const { enviando, errores, guardar } = usarGuardado(edicion, contexto.recargar);
  const aperturas = usarAperturas(edicion, contexto, () => (errores.value = {}));

  async function guardarYSeguir(registrarOtro: boolean): Promise<void> {
    const eraNuevo = edicion.value.id === null;
    if (!(await guardar())) return;
    if (registrarOtro && eraNuevo) aperturas.abrir();
    else edicion.value.abierta = false;
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, ...aperturas, guardar: guardarYSeguir, cerrar };
}
