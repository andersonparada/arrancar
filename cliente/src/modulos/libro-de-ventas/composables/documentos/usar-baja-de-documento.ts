import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDocumentos, type FichaDeDocumento } from '../../servicios/documentos.api';
import {
  datosDeAnulacion,
  edicionDeAnulacionAbierta,
  edicionDeAnulacionVacia,
  erroresDeAnulacion,
  mensajeDeEliminacion,
  type EdicionDeAnulacion,
} from './reglas-de-baja-de-documento';
import { fechaDe } from './edicion-de-documento';
import { recibioDeContado } from './reglas-de-liquidacion';

type FichaActual = Readonly<Ref<FichaDeDocumento | null>>;
type Peticion = ReturnType<typeof usarPeticion>;

/** Envía a la API y devuelve la respuesta, o `null` si falló (los errores ya se mostraron en la pantalla). */
function usarPeticion() {
  const { enviando, errores, enviar } = usarFormulario();

  async function pedir<T>(accion: () => Promise<T>): Promise<{ respuesta: T } | null> {
    let resultado: { respuesta: T } | null = null;
    await enviar(async () => {
      resultado = { respuesta: await accion() };
    });
    return resultado;
  }

  return { enviando, errores, pedir };
}

/** Los avisos que no bloquean (p. ej. período que puede estar declarado) se muestran uno por uno. */
function mostrarAvisos(lista: string[]): void {
  const avisos = usarAvisos();
  lista.forEach((aviso) => avisos.info(aviso));
}

function usarAnulacion(ficha: FichaActual, { errores, pedir }: Peticion, alAnular: (f: FichaDeDocumento) => void) {
  const edicion = ref<EdicionDeAnulacion>(edicionDeAnulacionVacia());
  const quedoDineroAFavor = ref(false);

  function abrir(): void {
    if (!ficha.value) return;
    edicion.value = edicionDeAnulacionAbierta(ficha.value.fechaEmision, fechaDe(new Date()));
    errores.value = {};
  }

  async function anular(): Promise<void> {
    if (!ficha.value) return;
    errores.value = erroresDeAnulacion(edicion.value, recibioDeContado(ficha.value));
    if (Object.keys(errores.value).length > 0) return;
    const { id } = ficha.value;
    const resultado = await pedir(() => apiDocumentos.anular(id, datosDeAnulacion(edicion.value)));
    if (!resultado) return;
    edicion.value.abierta = false;
    alAnular(resultado.respuesta.documento);
    quedoDineroAFavor.value = resultado.respuesta.quedoDineroAFavor;
    usarAvisos().exito('Registro anulado. Si la factura sigue vigente en la SAT, anúlela también allá.');
    mostrarAvisos(resultado.respuesta.avisos);
  }

  return { edicion, quedoDineroAFavor, abrir, anular };
}

async function eliminarConConfirmacion(ficha: FichaDeDocumento, { pedir }: Peticion, alEliminar: () => void) {
  const avisos = usarAvisos();
  const confirmado = await avisos.confirmar({
    titulo: 'Eliminar documento',
    mensaje: mensajeDeEliminacion(ficha),
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });
  const resultado = confirmado ? await pedir(() => apiDocumentos.eliminar(ficha.id)) : null;
  if (!resultado) return;
  alEliminar();
  avisos.exito('Documento eliminado.');
  mostrarAvisos(resultado.respuesta?.avisos ?? []);
}

/**
 * Anular el registro (con causa y motivo, en una ventana) y eliminarlo (con confirmación). `alAnular` recibe la
 * ficha ya anulada y `alEliminar` se llama cuando el documento dejó de existir.
 */
export function usarBajaDeDocumento(
  ficha: FichaActual,
  alAnular: (ficha: FichaDeDocumento) => void,
  alEliminar: () => void,
) {
  const peticion = usarPeticion();
  const { edicion, quedoDineroAFavor, abrir, anular } = usarAnulacion(ficha, peticion, alAnular);

  function eliminar(): Promise<void> {
    // Si se pidió desde la ventana de anular, se cierra para que la confirmación quede a la vista.
    edicion.value.abierta = false;
    return ficha.value ? eliminarConConfirmacion(ficha.value, peticion, alEliminar) : Promise.resolve();
  }

  const { enviando, errores } = peticion;
  return { edicion, quedoDineroAFavor, enviando, errores, abrirAnulacion: abrir, anular, eliminar };
}
