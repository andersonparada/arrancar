import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSaldosIniciales } from '../../servicios/saldos-iniciales.api';
import type { ClienteParaCobrar } from '../../servicios/tipos-de-cobros';
import type { SaldoInicial } from '../../servicios/tipos-de-saldos-iniciales';
import {
  datosDeSaldoInicial,
  edicionDeSaldoInicial,
  erroresDeSaldoInicial,
  resumenDeCorreccion,
  saldoInicialVacio,
  type EdicionDeSaldoInicial,
} from './edicion-de-saldo-inicial';

interface Contexto {
  fechaDeInicio: () => string;
  clientes: Ref<ClienteParaCobrar[]>;
  recargar: () => Promise<unknown>;
}

const enviarSaldo = (edicion: EdicionDeSaldoInicial) =>
  edicion.id
    ? apiSaldosIniciales.corregir(edicion.id, datosDeSaldoInicial(edicion))
    : apiSaldosIniciales.crear(datosDeSaldoInicial(edicion));

/** Al corregir se confirma con lo que va a pasar; lo nuevo no pide confirmación. */
function crearConfirmacion(clientes: Contexto['clientes']) {
  const avisos = usarAvisos();
  return async (edicion: EdicionDeSaldoInicial): Promise<boolean> => {
    if (!edicion.id) return true;
    const cliente = clientes.value.find(({ id }) => id === edicion.clienteId)?.nombre ?? 'el cliente';
    return avisos.confirmar({
      titulo: 'Corregir saldo inicial',
      mensaje: resumenDeCorreccion(edicion, cliente),
      textoConfirmar: 'Corregir',
    });
  };
}

/** El estado de la ventana: abierta y con qué. */
function usarEstadoDeVentana(limpiarErrores: () => void) {
  const abierta = ref(false);
  const edicion = ref<EdicionDeSaldoInicial>(saldoInicialVacio());
  function abrir(inicial: EdicionDeSaldoInicial): void {
    limpiarErrores();
    edicion.value = inicial;
    abierta.value = true;
  }
  return { abierta, edicion, abrir };
}

/**
 * La ventana para agregar o corregir un saldo inicial. «Guardar y agregar otro» deja el mismo cliente para cargar
 * seguidos sus documentos. Al corregir se confirma con lo que va a pasar.
 */
export function usarVentanaDeSaldoInicial({ fechaDeInicio, clientes, recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { abierta, edicion, abrir } = usarEstadoDeVentana(() => (errores.value = {}));
  const confirmado = crearConfirmacion(clientes);

  async function guardar(agregarOtro: boolean): Promise<void> {
    errores.value = erroresDeSaldoInicial(edicion.value, fechaDeInicio());
    if (Object.keys(errores.value).length > 0) return void avisos.error('Revise los campos marcados.');
    if (!(await confirmado(edicion.value))) return;
    const { id, clienteId } = edicion.value;
    let delServidor: string[] = [];
    if (!(await enviar(async () => (delServidor = (await enviarSaldo(edicion.value)).avisos ?? [])))) return;
    avisos.exito(id ? 'Saldo inicial corregido.' : 'Saldo inicial agregado.');
    delServidor.forEach((aviso) => avisos.info(aviso));
    if (agregarOtro && !id) abrir(saldoInicialVacio(clienteId));
    else abierta.value = false;
    await recargar();
  }

  const nuevo = (clienteId: string | null) => abrir(saldoInicialVacio(clienteId));
  const corregir = (saldo: SaldoInicial) => abrir(edicionDeSaldoInicial(saldo));
  const cerrar = () => (abierta.value = false);
  return { abierta, edicion, errores, enviando, guardar, abrirNuevo: nuevo, abrirCorreccion: corregir, cerrar };
}
