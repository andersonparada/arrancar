import { onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiUsuarios, type Usuario } from '@/modulos/core/servicios/usuarios.api';
import { apiCajasParaElegir, type CajaParaElegir } from '../../servicios/cajas-para-elegir.api';

/** Trae una lista que otra área administra; sin permiso o si falla, `null` y la pantalla lo explica. */
async function traerOpcional<T>(permiso: string, traer: () => Promise<T[]>): Promise<T[] | null> {
  if (!usarSesion().puede(permiso)) return null;
  return traer().catch(() => null);
}

/** Las cajas y los usuarios que una forma puede elegir; lo que no se pueda leer queda en `null`. */
export function usarOpcionesDeForma() {
  const cajas = ref<CajaParaElegir[] | null>([]);
  const usuarios = ref<Usuario[] | null>([]);

  onMounted(async () => {
    [cajas.value, usuarios.value] = await Promise.all([
      traerOpcional('cuentas-por-cobrar.cajas.ver', () => apiCajasParaElegir.listar()),
      traerOpcional('usuarios.ver', () => apiUsuarios.listar()),
    ]);
  });

  return { cajas, usuarios };
}
