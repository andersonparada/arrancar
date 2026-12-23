import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiMenus, type Menu } from '../../servicios/menus.api';
import { apiMostrador, type ProductoDelMostrador } from '../../servicios/mostrador.api';
import { porNombre } from '../reglas-del-mostrador';
import {
  copiaDeAyer,
  datosDeMenu,
  diaAnterior,
  edicionCerrada,
  hoyDelDispositivo,
  type EdicionDeMenu,
} from './edicion-de-menu';

const NO_CARGO = 'No se pudieron cargar los menús. Revise la conexión e intente de nuevo.';

/** Los menús de la fecha elegida. */
function usarLista() {
  const fecha = ref(hoyDelDispositivo());
  const carga = usarCarga(async () => porNombre(await apiMenus.listar(fecha.value)), [] as Menu[], NO_CARGO);
  watch(fecha, (nueva) => nueva && void carga.cargar());
  return { fecha, ...carga };
}

/** La ventana de un menú: guardar y eliminar. */
function usarVentanaDeMenu(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeMenu>(edicionCerrada());

  async function guardar(): Promise<void> {
    const { id } = edicion.value;
    const datos = datosDeMenu(edicion.value);
    const guardado = await enviar(() => (id ? apiMenus.actualizar(id, datos) : apiMenus.crear(datos)));
    if (!guardado) return;
    avisos.exito(`Menú «${datos.nombre}» guardado.`);
    edicion.value = edicionCerrada();
    await recargar();
  }

  async function eliminar(menu: Menu): Promise<void> {
    const acepta = await avisos.confirmar({
      titulo: 'Eliminar el menú',
      mensaje: `Se eliminará «${menu.nombre}» del ${formatearFecha(menu.fecha)}. Si ya tiene ventas no se puede: inactívelo.`,
      textoConfirmar: 'Eliminar',
    });
    if (!acepta || !(await enviar(() => apiMenus.eliminar(menu.id)))) return;
    avisos.exito(`Menú «${menu.nombre}» eliminado.`);
    await recargar();
  }

  return { edicion, enviando, errores, guardar, eliminar };
}

/** Repite en la fecha elegida los menús del día anterior que todavía no existan. */
function usarCopiaDeAyer(lista: ReturnType<typeof usarLista>) {
  const avisos = usarAvisos();
  const { enviando: copiando, enviar } = usarFormulario();

  async function crearTodos(fecha: string): Promise<void> {
    const faltan = copiaDeAyer(await apiMenus.listar(diaAnterior(fecha)), lista.datos.value, fecha);
    if (faltan.length === 0) return void avisos.info('El día anterior no tiene menús que falten en esta fecha.');
    const nombres = faltan.map((menu) => `«${menu.nombre}»`).join(', ');
    const acepta = await avisos.confirmar({
      titulo: 'Copiar el menú de ayer',
      mensaje: `Se crearán ${nombres} el ${formatearFecha(fecha)}, con los mismos productos, precios y cupos.`,
      textoConfirmar: 'Copiar',
    });
    if (!acepta) return;
    for (const menu of faltan) await apiMenus.crear(menu);
    avisos.exito(`Se copiaron: ${nombres}.`);
  }

  async function copiar(): Promise<void> {
    await enviar(() => crearTodos(lista.fecha.value));
    await lista.cargar();
  }

  return { copiando, copiar };
}

/** Los productos entre los que se arma el menú, por nombre. */
function usarProductosDelMenu() {
  const { datos } = usarCarga(
    async () => (await apiMostrador.catalogo()).productos,
    [] as ProductoDelMostrador[],
    'No se pudieron cargar los productos.',
  );
  return { productos: computed(() => opcionesDeRegistros(porNombre(datos.value), (p) => p.nombre, true)) };
}

/** La pantalla «Menú del día». */
export function usarMenus() {
  const lista = usarLista();
  return {
    ...lista,
    ...usarVentanaDeMenu(lista.cargar),
    ...usarCopiaDeAyer(lista),
    ...usarProductosDelMenu(),
  };
}
