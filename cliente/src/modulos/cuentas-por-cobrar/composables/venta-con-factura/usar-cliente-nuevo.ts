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
  otroConEseNit,
  type EdicionDeClienteNuevo,
} from './edicion-de-cliente-nuevo';

type Registro = Pick<ApiAltaDeCliente, 'registrar' | 'idDeCliente'>;

/** Ya quedó registrado; `cliente` es nulo si no se pudo saber con qué id elegirlo en la venta. */
interface AltaHecha {
  nombre: string;
  cliente: ClienteDeCaja | null;
}

class NitRepetido extends Error {
  constructor(otro: string) {
    super(`Ese NIT ya está registrado para ${otro}.`);
  }
}

/**
 * Si el servidor dice que se parece a otro, pregunta; con la confirmación lo registra de todas formas.
 * @throws NitRepetido si ese otro tiene el mismo NIT: no se puede guardar ni confirmando.
 */
async function registrarConConfirmacion(api: Registro, edicion: EdicionDeClienteNuevo) {
  const datos = datosDeClienteNuevo(edicion);
  try {
    return await api.registrar(datos, false);
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.codigo !== 'conflicto') throw error;
    const otro = otroConEseNit(error.detalles, datos.nit);
    if (otro) throw new NitRepetido(otro);
    const seguir = await usarAvisos().confirmar({
      titulo: 'Posible duplicado',
      mensaje: error.message,
      textoConfirmar: 'Guardar de todas formas',
    });
    return seguir ? api.registrar(datos, true) : null;
  }
}

/** Un fallo al leerlo no se propaga: el cliente ya existe y reintentar el formulario lo duplicaría. */
async function comoAltaHecha(api: Registro, creado: ClienteRegistrado): Promise<AltaHecha> {
  const { id, nombreMostrar: nombre, nit: identificador } = creado;
  try {
    return { nombre, cliente: { id: await api.idDeCliente(id), nombre, identificador } };
  } catch {
    return { nombre, cliente: null };
  }
}

/** El envío: un NIT que ya tiene otro se dice en su campo, diciendo de quién es. */
function usarRegistroDeCliente(api: Registro) {
  const { enviando, errores, enviar } = usarFormulario();

  async function registrar(edicion: EdicionDeClienteNuevo): Promise<AltaHecha | null> {
    errores.value = erroresDeClienteNuevo(edicion);
    if (Object.keys(errores.value).length > 0) return null;
    let alta: AltaHecha | null = null;
    let nitRepetido = '';
    await enviar(async () => {
      try {
        const creado = await registrarConConfirmacion(api, edicion);
        if (creado) alta = await comoAltaHecha(api, creado);
      } catch (error) {
        if (!(error instanceof NitRepetido)) throw error;
        nitRepetido = error.message;
      }
    });
    if (nitRepetido) errores.value = { nit: nitRepetido };
    return alta;
  }

  return { enviando, errores, registrar };
}

function elegirAlRegistrado({ nombre, cliente }: AltaHecha, elegir: (nuevo: ClienteDeCaja) => void): void {
  if (!cliente) {
    usarAvisos().error(`Se registró a ${nombre}, pero no se pudo elegir. Búsquelo por su nombre.`);
    return;
  }
  elegir(cliente);
  usarAvisos().exito('Cliente registrado.');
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
  /** Mientras se registra no se cierra: el cliente quedaría creado y elegido después de haber cancelado. */
  const cerrar = (): void => {
    if (!enviando.value) edicion.value = null;
  };

  async function guardar(): Promise<void> {
    if (!edicion.value || enviando.value) return;
    const alta = await registrar(edicion.value);
    if (!alta) return;
    cerrar();
    elegirAlRegistrado(alta, alCrear);
  }

  return { puede, edicion, enviando, errores, abrir, cerrar, guardar };
}
