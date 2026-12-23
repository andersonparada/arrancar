import { onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCobros } from '../../servicios/cobros.api';
import { apiSaldosIniciales, type CargoConOrigen } from '../../servicios/saldos-iniciales.api';
import type { EstadoDeLaCarga } from '../../servicios/tipos-de-saldos-iniciales';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import {
  aperturaVacia,
  erroresDeApertura,
  resumenDeApertura,
  solicitudDeApertura,
  type EdicionDeApertura,
} from './edicion-de-apertura';

/** Los cargos de saldo inicial con saldo del cliente elegido, el más viejo primero; vale la última respuesta. */
function usarCargosDeApertura(clienteId: Ref<string | null>) {
  const avisos = usarAvisos();
  const cargos = ref<CargoConOrigen[]>([]);
  const cargando = ref(false);
  let ultima = 0;
  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargos.value = [];
    if (!clienteId.value) return;
    cargando.value = true;
    try {
      const todos = (await apiCobros.cargosDelCliente(clienteId.value)) as CargoConOrigen[];
      if (peticion !== ultima) return;
      cargos.value = todos
        .filter(({ origen }) => origen === 'saldo_inicial')
        .sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision));
    } catch (error) {
      if (peticion === ultima) avisos.error(error instanceof Error ? error.message : 'No se pudo traer la cuenta.');
    }
    if (peticion === ultima) cargando.value = false;
  }
  return { cargos, cargando, cargar };
}

/** La carga inicial, para saber la fecha que tendrá; sin permiso de verla queda `null` y el servidor decide. */
function usarCargaDeLaEmpresa() {
  const sesion = usarSesion();
  const carga = ref<EstadoDeLaCarga | null>(null);
  onMounted(async () => {
    if (!sesion.puede('cuentas-por-cobrar.saldos-iniciales.ver')) return;
    const pagina = await apiSaldosIniciales.listar({ pagina: 1, limite: 1 }).catch(() => null);
    carga.value = pagina?.carga ?? null;
  });
  return carga;
}

interface Contexto {
  clienteInicial: string | null;
  /** Qué hacer con el cobro ya registrado. */
  alRegistrar: (cobroId: string) => unknown;
}

type Formulario = ReturnType<typeof usarFormulario>;
type Lista = ReturnType<typeof usarCargosDeApertura>;

interface Envio {
  formulario: Formulario;
  lista: Lista;
  edicion: Ref<EdicionDeApertura>;
  clienteId: Ref<string | null>;
  nombre: () => string;
  alRegistrar: Contexto['alRegistrar'];
}

/** Valida, confirma con el resumen y registra el cobro a la cuenta de apertura. */
function crearGuardado({ formulario, lista, edicion, clienteId, nombre, alRegistrar }: Envio) {
  const avisos = usarAvisos();
  return async function guardar(): Promise<void> {
    formulario.errores.value = erroresDeApertura(edicion.value, lista.cargos.value);
    if (Object.keys(formulario.errores.value).length > 0) return void avisos.error('Revise lo marcado.');
    const mensaje = resumenDeApertura(edicion.value.montos, nombre());
    if (!(await avisos.confirmar({ titulo: 'Aplicar a cuenta de apertura', mensaje, textoConfirmar: 'Aplicar' })))
      return;
    await formulario.enviar(async () => {
      const cobro = await apiSaldosIniciales.aplicarAApertura(solicitudDeApertura(clienteId.value!, edicion.value));
      avisos.exito('Aplicado a la cuenta de apertura.');
      edicion.value = aperturaVacia();
      await alRegistrar(cobro.id);
      await lista.cargar();
    });
  };
}

/** «Aplicar a cuenta de apertura»: cliente, documentos, montos, motivo y la confirmación con el resumen. */
export function usarApertura({ clienteInicial, alRegistrar }: Contexto) {
  const formulario = usarFormulario();
  const clienteId = ref<string | null>(clienteInicial);
  const edicion = ref<EdicionDeApertura>(aperturaVacia());
  const clientes = usarClientesDelCobro();
  const lista = usarCargosDeApertura(clienteId);
  watch(clienteId, () => {
    edicion.value = aperturaVacia();
    formulario.errores.value = {};
    void lista.cargar();
  });
  onMounted(lista.cargar);
  const nombre = () => clientes.clientes.value.find(({ id }) => id === clienteId.value)?.nombre ?? '';
  const guardar = crearGuardado({ formulario, lista, edicion, clienteId, nombre, alRegistrar });
  return { ...formulario, ...lista, clienteId, clientes, edicion, carga: usarCargaDeLaEmpresa(), guardar };
}
