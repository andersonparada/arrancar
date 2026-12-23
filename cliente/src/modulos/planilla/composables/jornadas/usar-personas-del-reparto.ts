import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiJornadas, type PersonaSugerida } from '../../servicios/jornadas.api';
import { personaNueva } from '../trabajadores/edicion-de-alta-rapida';
import { usarGeografiaDeLaLista } from '../trabajadores/usar-geografia-de-la-lista';
import { parteDeSugerida, type ParteEnEdicion } from './edicion-de-reparto';

/** Buscar por nombre o código a alguien que no salió en las sugerencias. */
function usarBusqueda(jornadaId: string) {
  const buscar = ref('');
  const hallados = ref<PersonaSugerida[] | null>(null);
  alDejarDeEscribir(buscar, async () => {
    const texto = buscar.value.trim();
    hallados.value = texto ? await apiJornadas.sugeridas(jornadaId, texto).catch(() => []) : null;
  });
  return { buscar, hallados };
}

/** Quien llegó sin ficha: se llena aquí y se da de alta al guardar el reparto. */
function usarAltas(partes: Ref<ParteEnEdicion[]>) {
  let siguiente = 1;
  const nuevas = computed(() => partes.value.flatMap((p) => (p.nueva ? [p] : [])));

  function darDeAlta(nombres: string): void {
    const nueva = { ...personaNueva(siguiente++, nuevas.value.at(-1)?.nueva ?? undefined), nombres };
    partes.value.push({
      clave: `nueva-${nueva.clave}`,
      trabajadorId: null,
      nombre: '',
      jornales: '1',
      unidades: '',
      sePagaPor: 'tarea',
      tipoDePago: null,
      cobraLasUnidades: true,
      conAusencia: false,
      nueva,
    });
  }

  return {
    nuevas,
    darDeAlta,
    geografia: usarGeografiaDeLaLista(() => nuevas.value.map((p) => p.nueva!)),
    puedeDarDeAlta: usarSesion().puede('planilla.trabajadores.crear'),
  };
}

/** Agregar y quitar personas del reparto, más allá de las sugeridas. */
export function usarPersonasDelReparto(
  jornadaId: string,
  partes: Ref<ParteEnEdicion[]>,
  mixto: 'tarea' | 'dia_y_tarea',
) {
  const busqueda = usarBusqueda(jornadaId);

  function agregar(persona: PersonaSugerida): void {
    if (!partes.value.some((p) => p.trabajadorId === persona.trabajadorId)) {
      partes.value.push(parteDeSugerida(persona, mixto));
    }
    busqueda.buscar.value = '';
    busqueda.hallados.value = null;
  }

  return {
    ...busqueda,
    ...usarAltas(partes),
    agregar,
    quitar: (clave: string) => (partes.value = partes.value.filter((p) => p.clave !== clave)),
  };
}
