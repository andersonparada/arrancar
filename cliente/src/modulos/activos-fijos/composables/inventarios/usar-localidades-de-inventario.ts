import { computed, onMounted, ref } from 'vue';
import { apiActivos } from '../../servicios/activos.api';

type Localidad = { id: string; nombre: string };

const porNombre = (a: Localidad, b: Localidad): number => a.nombre.localeCompare(b.nombre, 'es');

/** Las localidades activas, por nombre; si no se pueden traer, el inventario sigue siendo de toda la empresa. */
export function usarLocalidadesDeInventario() {
  const localidades = ref<Localidad[]>([]);
  onMounted(async () => {
    try {
      localidades.value = (await apiActivos.ubicaciones()).localidades;
    } catch {
      localidades.value = [];
    }
  });
  const ordenadas = computed(() => [...localidades.value].sort(porNombre));
  const opcionesParaAbrir = computed(() => [
    { valor: null, texto: 'Toda la empresa' },
    ...ordenadas.value.map((l) => ({ valor: l.id, texto: l.nombre })),
  ]);
  const opcionesParaEncontrado = computed(() => [
    { valor: null, texto: 'En su lugar (el de la lista)' },
    ...ordenadas.value.map((l) => ({ valor: l.id, texto: `En otra localidad: ${l.nombre}` })),
  ]);
  const nombreDe = (id: string): string => localidades.value.find((l) => l.id === id)?.nombre ?? 'otra localidad';
  return { opcionesParaAbrir, opcionesParaEncontrado, nombreDe };
}
