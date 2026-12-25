import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearNit } from '@/modulos/core/utilidades/formato';
import { apiCobros } from '../../servicios/cobros.api';
import type {
  CargoParaCobrar,
  ClienteParaCobrar,
  CuentaParaDepositar,
  RetencionPorDescontar,
} from '../../servicios/tipos-de-cobros';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';

const porNombre = (a: { texto: string }, b: { texto: string }): number =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Los clientes por nombre, con su NIT para distinguir a los que se llaman igual. */
export function opcionesDeClientes(clientes: ClienteParaCobrar[]): OpcionBuscable<string | null>[] {
  const opciones = clientes.map(({ id, nombre, nit }) => ({
    valor: id as string | null,
    texto: nit ? `${nombre} · NIT ${formatearNit(nit)}` : nombre,
  }));
  return [{ valor: null, texto: 'Elija un cliente' }, ...opciones.sort(porNombre)];
}

/** Las cuentas bancarias activas donde cabe un depósito (no las tarjetas de crédito), por nombre. */
export function opcionesDeCuentas(cuentas: CuentaParaDepositar[]): OpcionBuscable<string | null>[] {
  const opciones = cuentas
    .filter(({ activo, tipo }) => activo && tipo !== 'tarjeta_de_credito')
    .map(({ id, nombre, bancoNombre }) => ({
      valor: id as string | null,
      texto: bancoNombre ? `${nombre} · ${bancoNombre}` : nombre,
    }));
  return [{ valor: null, texto: 'Elija una cuenta' }, ...opciones.sort(porNombre)];
}

/** Los clientes para elegir; si no se pueden traer, avisa y deja la lista vacía. */
export function usarClientesDelCobro() {
  const avisos = usarAvisos();
  const clientes = ref<ClienteParaCobrar[]>([]);
  const cargando = ref(true);
  onMounted(async () => {
    try {
      clientes.value = await apiCobros.clientes();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la lista de clientes.');
    } finally {
      cargando.value = false;
    }
  });
  return { clientes, cargando, opciones: computed(() => opcionesDeClientes(clientes.value)) };
}

/** Las cuentas bancarias, solo si Bancos está activo; sin permiso o con error queda vacío y se dice por qué. */
export function usarCuentasParaDepositar() {
  const sesion = usarSesion();
  const cuentas = ref<CuentaParaDepositar[]>([]);
  const motivoDeFalla = ref<string | null>(null);
  const bancosActivo = computed(() => sesion.moduloActivo('bancos'));
  onMounted(async () => {
    if (!bancosActivo.value) return;
    try {
      cuentas.value = await apiCobros.cuentasParaDepositar();
    } catch {
      motivoDeFalla.value =
        'No se pudieron traer las cuentas bancarias. Puede que no tenga permiso para verlas: pida que se lo habiliten.';
    }
  });
  return { cuentas, motivoDeFalla, bancosActivo, opciones: computed(() => opcionesDeCuentas(cuentas.value)) };
}

/** La propuesta de clase de recibo para un anticipo; si no se puede traer, no viene nada marcado. */
export function usarClaseSugerida() {
  const claseSugerida = ref<ClaseDeRecibo | null>(null);
  onMounted(async () => {
    claseSugerida.value = await apiCobros.claseSugerida().catch(() => null);
  });
  return claseSugerida;
}

const mensajeDe = (error: unknown, respaldo: string): string => (error instanceof Error ? error.message : respaldo);

/** Lo que debe el cliente, la factura más vieja primero, y las retenciones que ya informó (si no se pueden leer, ninguna). */
async function conAntecedentes(clienteId: string, retenciones: RetencionPorDescontar[]) {
  if (retenciones.every(({ referenciaDeSaldoInicial }) => !referenciaDeSaldoInicial)) return retenciones;
  const antecedentes = await apiCobros.antecedentesDeRetenciones(clienteId).catch(() => []);
  return retenciones.map((una) => ({
    ...una,
    antecedente: antecedentes.find(({ retencionId }) => retencionId === una.id),
  }));
}

export const SIN_PERMISO_DE_RETENCIONES =
  'No puede ver las retenciones de este cliente. Antes de cobrar, pregunte si le retuvo impuesto.';
export const FALLO_DE_RETENCIONES =
  'No se pudieron traer las retenciones de este cliente. Vuelva a intentar antes de cobrar.';

interface RetencionesDelCliente {
  retenciones: RetencionPorDescontar[];
  aviso: string | null;
}

const sinRetenciones = (aviso: string | null): RetencionesDelCliente => ({ retenciones: [], aviso });

/** Las retenciones ya informadas. Se guardan en Libro de ventas: sin el módulo no se piden, y sin permiso se avisa. */
async function traerRetenciones(clienteId: string): Promise<RetencionesDelCliente> {
  const sesion = usarSesion();
  if (!sesion.moduloActivo('libro-de-ventas')) return sinRetenciones(null);
  if (!sesion.puede('libro-de-ventas.retenciones.ver')) return sinRetenciones(SIN_PERMISO_DE_RETENCIONES);
  try {
    const retenciones = await apiCobros.retencionesDelCliente(clienteId);
    return { retenciones: await conAntecedentes(clienteId, retenciones), aviso: null };
  } catch {
    return sinRetenciones(FALLO_DE_RETENCIONES);
  }
}

async function traerLaCuenta(clienteId: string) {
  const [facturas, delCliente] = await Promise.all([
    apiCobros.cargosDelCliente(clienteId),
    traerRetenciones(clienteId),
  ]);
  // Llegan de la más nueva a la más vieja: al revés, dos cargos de una factura quedan en el orden en que entraron.
  const cargos = [...facturas].reverse().sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision));
  return { cargos, ...delCliente };
}

/** Lo que se sabe de la cuenta del cliente elegido; `fallo` dice por qué no se pudo traer. */
function estadoDeLaCuenta() {
  return {
    cargos: ref<CargoParaCobrar[]>([]),
    retenciones: ref<RetencionPorDescontar[]>([]),
    avisoDeRetenciones: ref<string | null>(null),
    cargando: ref(false),
    fallo: ref<string | null>(null),
  };
}

/** Quita lo del cliente anterior antes de pedir lo del nuevo. */
function vaciarCuenta({ cargos, retenciones, avisoDeRetenciones, fallo }: ReturnType<typeof estadoDeLaCuenta>): void {
  cargos.value = [];
  retenciones.value = [];
  avisoDeRetenciones.value = null;
  fallo.value = null;
}

/** Las facturas con saldo y las retenciones por descontar del cliente elegido; solo vale la respuesta del último cliente. */
export function usarCuentaDelCliente(clienteId: Ref<string | null>) {
  const estado = estadoDeLaCuenta();
  let ultimo = 0;

  async function cargar(id: string | null): Promise<void> {
    const peticion = ++ultimo;
    vaciarCuenta(estado);
    estado.cargando.value = id !== null;
    if (!id) return;
    try {
      const cuenta = await traerLaCuenta(id);
      if (peticion !== ultimo) return;
      estado.cargos.value = cuenta.cargos;
      estado.retenciones.value = cuenta.retenciones;
      estado.avisoDeRetenciones.value = cuenta.aviso;
    } catch (error) {
      if (peticion !== ultimo) return;
      estado.fallo.value = mensajeDe(error, 'No se pudo traer lo que debe el cliente.');
    }
    estado.cargando.value = false;
  }

  watch(clienteId, cargar, { immediate: true });
  return { ...estado, reintentar: () => cargar(clienteId.value) };
}
