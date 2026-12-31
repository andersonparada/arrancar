import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPorFacturar, type EntradaPorFacturar } from '../../servicios/por-facturar.api';
import { REVISE_LOS_CAMPOS } from '../compartido/avisos-del-formulario';
import { fechaDeHoy } from '../compartido/fechas';
import {
  datosDeBaja,
  datosDeDevolucion,
  erroresDeBaja,
  erroresDeDevolucion,
  renglonesPendientes,
  type EdicionDeBaja,
  type EdicionDeDevolucion,
} from './edicion-de-cierres';

interface Pasos<Edicion> {
  nueva: (entrada: EntradaPorFacturar | null) => Edicion;
  errores: (edicion: Edicion) => Record<string, string>;
  confirmacion: { titulo: string; mensaje: string; textoConfirmar: string };
  enviar: (entradaId: string, edicion: Edicion, clave: string) => Promise<unknown>;
  hecho: string;
}

/** Devolver o marcar que no se va a pagar: se escribe cuánto, se confirma y se envía con una clave por ventana abierta. */
function usarCierre<Edicion>(pasos: Pasos<Edicion>, alTerminar: () => Promise<void>) {
  const abierta = ref(false);
  const edicion = ref(pasos.nueva(null)) as Ref<Edicion>;
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  let entradaId = '';
  let clave = '';

  function abrir(entrada: EntradaPorFacturar): void {
    [entradaId, clave] = [entrada.id, crypto.randomUUID()];
    errores.value = {};
    edicion.value = pasos.nueva(entrada);
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    errores.value = pasos.errores(edicion.value);
    if (Object.keys(errores.value).length) return avisos.error(REVISE_LOS_CAMPOS);
    if (!(await avisos.confirmar(pasos.confirmacion))) return;
    if (!(await enviar(() => pasos.enviar(entradaId, edicion.value, clave)))) return;
    abierta.value = false;
    avisos.exito(pasos.hecho);
    await alTerminar();
  }

  return { abierta, edicion, enviando, errores, abrir, guardar };
}

const DEVOLUCION: Pasos<EdicionDeDevolucion> = {
  nueva: (entrada) => ({
    fecha: fechaDeHoy(),
    motivo: '',
    seLaLlevo: '',
    renglones: entrada ? renglonesPendientes(entrada) : [],
  }),
  errores: erroresDeDevolucion,
  confirmacion: {
    titulo: 'Devolver al proveedor',
    mensaje: 'Sale de la bodega lo escrito y deja de estar pendiente de factura.',
    textoConfirmar: 'Devolver',
  },
  enviar: (id, edicion, clave) => apiPorFacturar.devolver(id, datosDeDevolucion(edicion, clave)),
  hecho: 'Devolución registrada.',
};

const BAJA: Pasos<EdicionDeBaja> = {
  nueva: (entrada) => ({
    fecha: fechaDeHoy(),
    claseDeBaja: null,
    motivo: '',
    soporte: '',
    renglones: entrada ? renglonesPendientes(entrada) : [],
  }),
  errores: erroresDeBaja,
  confirmacion: {
    titulo: 'No se va a pagar',
    mensaje: 'Ya no aparece como deuda y queda registrado quién lo hizo. El producto se queda en la bodega.',
    textoConfirmar: 'No se va a pagar',
  },
  enviar: (id, edicion, clave) => apiPorFacturar.darDeBaja(id, datosDeBaja(edicion, clave)),
  hecho: 'Anotado: no se va a pagar.',
};

export const usarDevolucionSinFactura = (alTerminar: () => Promise<void>) => usarCierre(DEVOLUCION, alTerminar);

export const usarBajaSinFactura = (alTerminar: () => Promise<void>) => usarCierre(BAJA, alTerminar);
