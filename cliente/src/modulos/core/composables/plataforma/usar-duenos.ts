import { computed, ref } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { apiDuenos, type DuenosDeUnaEmpresa } from '../../servicios/duenos.api';
import type { CuentaPlataforma } from '../../servicios/plataforma.api';
import { usarFormulario } from '../usar-formulario';

const SIN_DUENOS: DuenosDeUnaEmpresa = { duenos: [], candidatos: [] };

/** La ventana de soporte «Dueños»: se elige la empresa de la cuenta, y en ella se nombra o se retira. */
export function usarDuenos() {
  const estado = usarEstadoDeDuenos();
  const { enviando, errores, enviar } = usarFormulario();
  const avisos = usarAvisos();
  const nuevo = ref({ usuarioId: null as string | null, motivo: '' });

  async function nombrar(): Promise<void> {
    const datos = { usuarioId: nuevo.value.usuarioId ?? '', motivo: nuevo.value.motivo };
    if (!(await enviar(() => apiDuenos.nombrar(estado.empresa(), datos)))) return;
    avisos.exito('Dueño nombrado.');
    nuevo.value = { usuarioId: null, motivo: '' };
    await estado.cargar();
  }

  async function retirar(duenoId: string, motivo: string): Promise<void> {
    if (!(await enviar(() => apiDuenos.retirar(estado.empresa(), { duenoId, motivo })))) return;
    avisos.exito('Nombramiento retirado.');
    await estado.cargar();
  }

  return { ...estado, nuevo, nombrar, retirar, enviando, errores };
}

function usarEstadoDeDuenos() {
  const avisos = usarAvisos();
  const cuenta = ref<CuentaPlataforma | null>(null);
  const empresas = ref<{ id: string; nombre: string }[]>([]);
  const empresaId = ref<string | null>(null);
  const vista = ref(SIN_DUENOS);
  const empresa = () => ({ cuentaId: cuenta.value!.id, empresaId: empresaId.value! });
  const avisar = (error: unknown) => avisos.error(error instanceof Error ? error.message : 'No se pudo cargar.');

  async function cargar(): Promise<void> {
    vista.value = SIN_DUENOS;
    if (empresaId.value) vista.value = await apiDuenos.listar(empresa()).catch((e) => (avisar(e), SIN_DUENOS));
  }

  async function elegir(id: string | null): Promise<void> {
    empresaId.value = id;
    await cargar();
  }

  async function abrir(elegida: CuentaPlataforma): Promise<void> {
    cuenta.value = elegida;
    empresas.value = await apiDuenos.empresasDeLaCuenta(elegida.id).catch((e) => (avisar(e), []));
    await elegir(empresas.value[0]?.id ?? null);
  }

  const cerrar = (): void => void (cuenta.value = null);
  const opcionesDeEmpresa = computed(() => empresas.value.map(({ id, nombre }) => ({ valor: id, texto: nombre })));

  return { cuenta, empresaId, vista, opcionesDeEmpresa, empresa, cargar, elegir, abrir, cerrar };
}
