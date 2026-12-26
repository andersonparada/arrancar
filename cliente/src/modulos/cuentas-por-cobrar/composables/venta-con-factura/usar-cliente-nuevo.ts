import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiAltaDeCliente, type ApiAltaDeCliente, type ClienteRegistrado } from '../../servicios/alta-de-cliente.api';
import type { ClienteDeCaja } from '../../servicios/tipos-de-pagos-en-caja';
import {
  clienteNuevoDesde,
  datosDeClienteNuevo,
  erroresDeClienteNuevo,
  type EdicionDeClienteNuevo,
} from './edicion-de-cliente-nuevo';

type Registro = Pick<ApiAltaDeCliente, 'registrar'>;

/** Si el servidor dice que se parece a otro, pregunta; con la confirmación lo registra de todas formas. */
async function registrarConConfirmacion(api: Registro, edicion: EdicionDeClienteNuevo) {
  const datos = datosDeClienteNuevo(edicion);
  try {
    return await api.registrar(datos, false);
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.codigo !== 'conflicto') throw error;
    const seguir = await usarAvisos().confirmar({
      titulo: 'Posible duplicado',
      mensaje: error.message,
      textoConfirmar: 'Guardar de todas formas',
    });
    return seguir ? api.registrar(datos, true) : null;
  }
}

const esNitRepetido = (error: unknown): error is ErrorApi =>
  error instanceof ErrorApi && error.codigo === 'nit_ya_registrado';

/** El envío: un NIT que ya tiene otro se dice en su campo, con el mensaje del servidor. */
function usarRegistroDeCliente(api: Registro) {
  const { enviando, errores, enviar } = usarFormulario();

  async function registrar(edicion: EdicionDeClienteNuevo): Promise<ClienteRegistrado | null> {
    errores.value = erroresDeClienteNuevo(edicion);
    if (Object.keys(errores.value).length > 0) return null;
    let creado: ClienteRegistrado | null = null;
    let nitRepetido = '';
    await enviar(async () => {
      try {
        creado = await registrarConConfirmacion(api, edicion);
      } catch (error) {
        if (!esNitRepetido(error)) throw error;
        nitRepetido = error.message;
      }
    });
    if (nitRepetido) errores.value = { nit: nitRepetido };
    return creado;
  }

  return { enviando, errores, registrar };
}

/** El alta del cliente sin salir de la venta: solo para quien ya puede registrar clientes en el directorio. */
export function usarClienteNuevo(alCrear: (nuevo: ClienteDeCaja) => void, api: Registro = apiAltaDeCliente) {
  const sesion = usarSesion();
  const { enviando, errores, registrar } = usarRegistroDeCliente(api);
  const edicion = ref<EdicionDeClienteNuevo | null>(null);
  const puede = computed(() => sesion.puede('terceros.crear') && sesion.puede('clientes.crear'));

  const abrir = (busqueda: string): void => {
    errores.value = {};
    edicion.value = clienteNuevoDesde(busqueda);
  };
  const cerrar = (): void => void (edicion.value = null);

  async function guardar(): Promise<void> {
    if (!edicion.value || enviando.value) return;
    const creado = await registrar(edicion.value);
    if (!creado) return;
    alCrear({ id: creado.id, nombre: creado.nombreMostrar, identificador: creado.nit });
    cerrar();
    usarAvisos().exito('Cliente registrado.');
  }

  return { puede, edicion, enviando, errores, abrir, cerrar, guardar };
}
