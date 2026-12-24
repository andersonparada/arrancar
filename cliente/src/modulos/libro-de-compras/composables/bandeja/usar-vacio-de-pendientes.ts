import { computed, ref } from 'vue';
import { apiDteRecibidos, type EstadoDeDte } from '../../servicios/dte-recibidos.api';
import { VACIO_DE_LA_BANDEJA, VACIO_YA_REGISTRADOS } from '../../textos-de-la-bandeja';

/**
 * Lo que dice la pestaña de pendientes cuando está vacía: la invitación a cargar el archivo solo si nunca se cargó un
 * DTE. Mientras no se sabe (o si la consulta falla) no afirma nada que pueda ser falso.
 */
export function usarVacioDePendientes(estado: EstadoDeDte) {
  const seCargoAlguno = ref(true);

  if (estado === 'pendiente') {
    void apiDteRecibidos
      .listar({ limite: 1 })
      .then(({ total }) => (seCargoAlguno.value = total > 0))
      .catch(() => undefined);
  }

  return computed(() => (seCargoAlguno.value ? VACIO_YA_REGISTRADOS : VACIO_DE_LA_BANDEJA));
}
