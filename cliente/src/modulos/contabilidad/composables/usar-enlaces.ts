import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCuentas, type Cuenta } from '../servicios/cuentas.api';
import { apiEnlaces, type RolDeEnlace } from '../servicios/enlaces.api';
import { apiReportes } from '../servicios/reportes.api';
import {
  bloquesDeEnlaces,
  consecuenciaDeQuitar,
  contarPendientes,
  cuentasEnlazables,
  type FilaDeEnlace,
  type LlavesDelRol,
} from './edicion-de-enlaces';
import { avisoDeLaCuentaAnterior } from './ayudas-de-enlaces';
import { marcarFalloDeCarga } from './marcar-fallo-de-carga';

interface Datos {
  roles: RolDeEnlace[];
  cuentas: Cuenta[];
  /** `null` = no se pudieron traer los registros de ese rol. */
  llaves: Record<string, LlavesDelRol>;
}

type Avisos = ReturnType<typeof usarAvisos>;

/** Las cuentas solo se ofrecen a quien puede verlas; sin ellas la pantalla se ve pero no se elige nada. */
const cuentasSiPuede = (puede: boolean): Promise<Cuenta[]> => (puede ? apiCuentas.listar() : Promise.resolve([]));

/** Los registros que ofrece cada módulo para los roles con llave; si uno falla, queda en `null` para no confundirlo con «ninguno». */
async function llavesDe(roles: RolDeEnlace[]): Promise<Record<string, LlavesDelRol>> {
  const conLlave = roles.filter((rol) => rol.admiteLlave);
  const listas = await Promise.all(conLlave.map((rol) => apiEnlaces.llaves(rol.rol).catch(() => null)));
  return Object.fromEntries(conLlave.map((rol, posicion) => [rol.rol, listas[posicion] ?? null]));
}

async function traerTodo(puedeVerCuentas: boolean): Promise<Datos> {
  const roles = await apiEnlaces.listar();
  const [cuentas, llaves] = await Promise.all([cuentasSiPuede(puedeVerCuentas), llavesDe(roles)]);
  return { roles, cuentas, llaves };
}

function mensajeDeEnlazado(rol: RolDeEnlace, cuenta: Cuenta): string {
  const base = `Enlazado con ${cuenta.codigo} ${cuenta.nombre}.`;
  return rol.esDeAuxiliar && !cuenta.esDeControl ? `${base} La cuenta quedó marcada como cuenta de control.` : base;
}

interface CambioDeCuenta {
  rol: RolDeEnlace;
  fila: FilaDeEnlace;
  nueva: Cuenta;
}

const confirmarCambio = (avisos: Avisos, { rol, fila, nueva }: CambioDeCuenta): Promise<boolean> =>
  avisos.confirmar({
    titulo: 'Cambiar la cuenta',
    mensaje: `«${fila.nombre}» pasará de ${fila.enlace?.cuentaCodigo} ${fila.enlace?.cuentaNombre} a ${nueva.codigo} ${nueva.nombre}. Solo afecta a lo que se contabilice desde ahora; lo ya contabilizado no cambia, salvo que regenere un período abierto: ahí las partidas automáticas se rehacen con la cuenta nueva.${correccionesAlCambiar(rol, fila)}`,
    textoConfirmar: 'Cambiar',
  });

const correccionesAlCambiar = (rol: RolDeEnlace, { enlace }: FilaDeEnlace): string =>
  enlace ? avisoDeLaCuentaAnterior(rol.rol, { codigo: enlace.cuentaCodigo, nombre: enlace.cuentaNombre }) : '';

const confirmarQuitar = (avisos: Avisos, rol: RolDeEnlace, fila: FilaDeEnlace): Promise<boolean> =>
  avisos.confirmar({
    titulo: 'Quitar el enlace',
    mensaje: `«${fila.nombre}» dejará de usar ${fila.enlace?.cuentaCodigo} ${fila.enlace?.cuentaNombre}. ${consecuenciaDeQuitar(rol, fila)}`,
    textoConfirmar: 'Quitar',
    peligroso: true,
  });

/** Corre una acción sobre una fila: la deja ocupada, avisa el resultado y trae de nuevo los roles al terminar. */
function usarAccionSobreLaFila(datos: Ref<Datos>) {
  const avisos = usarAvisos();
  const ocupadas = ref(new Set<string>());

  async function sobreLaFila(rol: RolDeEnlace, fila: FilaDeEnlace, accion: () => Promise<string>): Promise<void> {
    const clave = `${rol.rol}|${fila.llave ?? ''}`;
    ocupadas.value = new Set(ocupadas.value).add(clave);
    try {
      avisos.exito(await accion());
      datos.value = { ...datos.value, roles: await apiEnlaces.listar() };
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo guardar el enlace.');
    } finally {
      ocupadas.value = new Set([...ocupadas.value].filter((otra) => otra !== clave));
    }
  }

  return { avisos, ocupadas, sobreLaFila };
}

/** Elegir, cambiar o quitar la cuenta de una fila, con la confirmación que pide cada caso. */
function usarCambiosDeEnlace(datos: Ref<Datos>, cuentas: ComputedRef<Cuenta[]>) {
  const { avisos, ocupadas, sobreLaFila } = usarAccionSobreLaFila(datos);

  async function elegir(rol: RolDeEnlace, fila: FilaDeEnlace, cuentaId: string): Promise<void> {
    const cuenta = cuentas.value.find((c) => c.id === cuentaId);
    if (!cuenta || cuentaId === fila.enlace?.cuentaId) return;
    if (fila.enlace && !(await confirmarCambio(avisos, { rol, fila, nueva: cuenta }))) return;
    await sobreLaFila(rol, fila, async () => {
      await apiEnlaces.guardar(rol.rol, { llave: fila.llave, cuentaId });
      return mensajeDeEnlazado(rol, cuenta);
    });
  }

  async function quitar(rol: RolDeEnlace, fila: FilaDeEnlace): Promise<void> {
    const enlace = fila.enlace;
    if (!enlace || !(await confirmarQuitar(avisos, rol, fila))) return;
    await sobreLaFila(rol, fila, async () => {
      await apiEnlaces.quitar(enlace.id);
      return 'Enlace quitado.';
    });
  }

  return { ocupadas, elegir, quitar };
}

/**
 * Cuántos movimientos están detenidos porque falta una cuenta; es la prueba de lo que la empresa sí usa. Se vuelve a
 * preguntar cada vez que cambian los enlaces (elegir, quitar, importar o reintentar).
 */
function usarMovimientosEsperando(datos: Ref<Datos>): Ref<number> {
  const esperando = ref(0);
  if (!usarSesion().puede('contabilidad.reportes.ver')) return esperando;
  const contar = () =>
    void apiReportes
      .hechosSinPartida({ codigo: 'falta_enlace', limite: 1 })
      .then(({ total }) => (esperando.value = total))
      .catch(() => undefined);
  contar();
  watch(() => datos.value.roles, contar);
  return esperando;
}

/** Lo que falta: las cuentas sin elegir y los movimientos que ya esperan una. */
function usarPendientes(datos: Ref<Datos>) {
  return {
    pendientes: computed(() => contarPendientes(datos.value.roles, datos.value.llaves)),
    esperando: usarMovimientosEsperando(datos),
  };
}

/** Los enlaces contables: roles por módulo, lo que falta y elegir, cambiar o quitar la cuenta de cada fila. */
export function usarEnlaces(puedeVerCuentas: boolean) {
  const soloFaltantes = ref(false);
  const fallo = ref(false);
  const { datos, cargando, cargar } = usarCarga<Datos>(
    marcarFalloDeCarga(() => traerTodo(puedeVerCuentas), fallo),
    { roles: [], cuentas: [], llaves: {} },
    'No se pudieron traer los enlaces.',
  );
  const { pendientes, esperando } = usarPendientes(datos);
  const cuentas = computed(() => cuentasEnlazables(datos.value.cuentas));
  const bloques = computed(() => bloquesDeEnlaces(datos.value.roles, datos.value.llaves, soloFaltantes.value));
  const cambios = usarCambiosDeEnlace(datos, cuentas);
  const intercambio = usarIntercambio(apiEnlaces.intercambio, cargar);
  const vista = { pendientes, esperando, bloques, soloFaltantes };
  return { ...vista, cuentas, cargando, fallo, cargar, datos, intercambio, ...cambios };
}
