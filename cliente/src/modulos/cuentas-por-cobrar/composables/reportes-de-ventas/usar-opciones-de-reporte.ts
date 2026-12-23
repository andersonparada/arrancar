import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiUsuarios } from '@/modulos/core/servicios/usuarios.api';
import { apiCajasParaElegir } from '../../servicios/cajas-para-elegir.api';
import { apiFormas } from '../../servicios/formas.api';
import { itemsDeUsuarios } from '../formas/opciones-de-forma';
import type { CampoDeReporte, DefinicionDeReporte } from './definiciones-de-reportes';
import { OPCIONES_FIJAS, opcionesPorNombre, type Nombrado } from './opciones-de-reporte';

/** Una lista de la que se elige; sin el permiso de verla (o si el reporte no la usa) no se pide. */
function usarLista(permiso: string, usa: () => boolean, traer: () => Promise<Nombrado[]>) {
  const puede = usarSesion().puede(permiso);
  const { datos } = usarCarga(
    async () => (puede && usa() ? traer() : []),
    [] as Nombrado[],
    'No se pudieron cargar las opciones de los filtros.',
  );
  return { puede, datos };
}

/** Las personas con acceso a la empresa, también las inactivas: pueden tener historia. */
async function personasDe(empresaId: string | null): Promise<Nombrado[]> {
  const usuarios = await apiUsuarios.listar();
  return itemsDeUsuarios(
    usuarios,
    empresaId,
    usuarios.map(({ id }) => id),
  ).map(({ id, texto }) => ({ id, nombre: texto }));
}

/** Las tres listas que dependen de permisos, y los filtros que sin ellos no se ofrecen. */
function usarListas(usa: (...campos: CampoDeReporte[]) => boolean) {
  const sesion = usarSesion();
  const cajas = usarLista(
    'cuentas-por-cobrar.cajas.ver',
    () => usa('cajaId'),
    () => apiCajasParaElegir.listar(),
  );
  const formas = usarLista(
    'cuentas-por-cobrar.formas.ver',
    () => usa('formaId'),
    () => apiFormas.listar(),
  );
  const personas = usarLista(
    'usuarios.ver',
    () => usa('vendedorId', 'usuarioId'),
    () => personasDe(sesion.empresa?.id ?? null),
  );
  const sinPermiso: CampoDeReporte[] = [
    ...(cajas.puede ? [] : (['cajaId'] as const)),
    ...(formas.puede ? [] : (['formaId'] as const)),
    ...(personas.puede ? [] : (['vendedorId', 'usuarioId'] as const)),
  ];
  return { cajas: cajas.datos, formas: formas.datos, personas: personas.datos, sinPermiso };
}

/** Las opciones de cada selector y cuáles filtros se pueden ofrecer con los permisos del usuario. */
export function usarOpcionesDeReporte(definicion: Ref<DefinicionDeReporte | undefined>) {
  const usa = (...campos: CampoDeReporte[]) => !!definicion.value?.campos.some((campo) => campos.includes(campo));
  const { cajas, formas, personas, sinPermiso } = usarListas(usa);
  const campos = computed(() => definicion.value?.campos.filter((campo) => !sinPermiso.includes(campo)) ?? []);
  const opciones = computed(() => ({
    ...OPCIONES_FIJAS,
    cajaId: opcionesPorNombre('Todas las cajas', cajas.value),
    formaId: opcionesPorNombre('Todas las formas', formas.value),
    vendedorId: opcionesPorNombre('Todos los vendedores', personas.value),
    usuarioId: opcionesPorNombre('Todos los usuarios', personas.value),
  }));
  return { campos, opciones };
}
