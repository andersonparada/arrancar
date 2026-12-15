import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiUsuarios, type Usuario } from '@/modulos/core/servicios/usuarios.api';
import { nombreDelUsuario, opcionesDeCustodios } from './edicion-de-retiro';

const SIN_USUARIOS: Usuario[] = [];

/**
 * Quién puede ser custodio: con permiso de ver usuarios, los de la empresa; sin él, solo quien mira (se ofrece a sí mismo).
 * El servidor revisa que el custodio pueda entregar.
 */
export function usarCustodios() {
  const sesion = usarSesion();
  const puedeElegir = sesion.puede('usuarios.ver');
  const usuarios = usarCarga(
    () => (puedeElegir ? apiUsuarios.listar() : Promise.resolve(SIN_USUARIOS)),
    SIN_USUARIOS,
    'No se pudieron cargar los usuarios.',
  );
  const opciones = computed(() => {
    if (puedeElegir) return opcionesDeCustodios(usuarios.datos.value, sesion.empresa?.id ?? null);
    const yo = sesion.usuario;
    return yo ? [{ valor: yo.id, texto: `${yo.nombre} (yo)` }] : [];
  });
  return {
    opciones,
    puedeElegir,
    nombreDe: (id: string): string => {
      const usuario = usuarios.datos.value.find((u) => u.id === id);
      return usuario ? nombreDelUsuario(usuario) : (sesion.usuario?.nombre ?? 'el custodio');
    },
  };
}
