import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSaldosIniciales, type SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { apiTrabajadoresParaSaldos, type TrabajadorParaSaldo } from '../../servicios/trabajadores-para-saldos.api';
import { datosParaGuardar, edicionDe, edicionNueva, erroresDeSaldo, type EdicionDeSaldo } from './edicion-de-saldo';
import { opcionesDePersonas } from './opciones-de-personas';
import { MENSAJE_DE_CORREGIR } from './textos-de-saldos';

interface Contexto {
  recargar: () => Promise<void>;
  /** Las personas que ya tienen saldo cargado. */
  conSaldo: () => ReadonlySet<string>;
  /** El día de corte de la carga (`aaaa-mm-dd`); `null` si no se sabe. */
  corte: () => string | null;
}

const SIN_PERSONAS: TrabajadorParaSaldo[] = [];

const enviarSaldo = (edicion: EdicionDeSaldo) =>
  edicion.id
    ? apiSaldosIniciales.corregir(edicion.id, datosParaGuardar(edicion))
    : apiSaldosIniciales.cargar({ trabajadorId: edicion.trabajadorId ?? '', ...datosParaGuardar(edicion) });

/** Las personas con relación vigente al corte que se pueden elegir; se piden al abrir la ventana para cargar uno nuevo. */
function usarPersonas() {
  const { datos, cargar } = usarCarga(
    () => apiTrabajadoresParaSaldos.alCorte(),
    SIN_PERSONAS,
    'No se pudo cargar la lista de personas.',
  );
  return { personas: datos, cargarPersonas: cargar };
}

/** Validar, confirmar si se corrige, enviar y avisar; devuelve si se guardó. */
function usarGuardado(edicion: Ref<EdicionDeSaldo>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<boolean> {
    errores.value = erroresDeSaldo(edicion.value);
    if (Object.keys(errores.value).length) {
      avisos.error('Revise los campos marcados.');
      return false;
    }
    const corrige = edicion.value.id !== null;
    if (corrige && !(await avisos.confirmar({ titulo: 'Corregir saldo inicial', mensaje: MENSAJE_DE_CORREGIR }))) {
      return false;
    }
    if (!(await enviar(() => enviarSaldo(edicion.value)))) return false;
    avisos.exito(corrige ? 'Saldo inicial corregido.' : 'Saldo inicial cargado.');
    await recargar();
    return true;
  }

  return { enviando, errores, guardar };
}

/**
 * La ventana para cargar o corregir el saldo de una persona. «Guardar y cargar otra» deja la ventana vacía para seguir
 * con la siguiente persona; al corregir se confirma con lo que va a pasar.
 */
export function usarVentanaDeSaldo({ recargar, conSaldo, corte }: Contexto) {
  const edicion = ref<EdicionDeSaldo>({ ...edicionNueva(), abierta: false });
  const { personas, cargarPersonas } = usarPersonas();
  const { enviando, errores, guardar } = usarGuardado(edicion, recargar);

  function abrir(saldo?: SaldoInicial): void {
    errores.value = {};
    edicion.value = saldo ? edicionDe(saldo) : edicionNueva(null, corte());
    if (!saldo) void cargarPersonas();
  }

  async function guardarYSeguir(cargarOtra: boolean): Promise<void> {
    const eraNuevo = edicion.value.id === null;
    if (!(await guardar())) return;
    if (cargarOtra && eraNuevo) abrir();
    else edicion.value.abierta = false;
  }

  const opciones = computed(() => opcionesDePersonas(personas.value, conSaldo(), edicion.value.trabajadorId));
  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, opcionesDePersonas: opciones, abrir, guardar: guardarYSeguir, cerrar };
}
