import { onMounted, ref, watch, type Ref } from 'vue';
import type { Ubicacion } from '@/modulos/core/composables/usar-geografia';
import { apiGeografia, type Departamento, type Municipio } from '@/modulos/core/servicios/geografia.api';

type Municipios = Ref<Record<string, Municipio[]>>;

/** Pide los municipios de un departamento una sola vez. */
async function traerMunicipios(porDepartamento: Municipios, codigo: string): Promise<void> {
  if (codigo in porDepartamento.value) return;
  porDepartamento.value = { ...porDepartamento.value, [codigo]: [] };
  porDepartamento.value = { ...porDepartamento.value, [codigo]: await apiGeografia.listarMunicipios(codigo) };
}

/** Vacía el municipio de las filas cuyo departamento cambió y ya no lo contiene. */
function vaciarMunicipiosQueNoCorresponden(porDepartamento: Municipios, ubicaciones: Ubicacion[]): void {
  for (const ubicacion of ubicaciones) {
    const lista = porDepartamento.value[ubicacion.departamentoCodigo ?? ''];
    const sigueSiendoSuyo = lista?.some((municipio) => municipio.codigo === ubicacion.municipioCodigo);
    if (lista?.length && ubicacion.municipioCodigo && !sigueSiendoSuyo) ubicacion.municipioCodigo = null;
  }
}

/**
 * Departamentos y municipios para una lista de personas en la misma pantalla (el alta rápida): los departamentos se
 * piden una vez y los municipios de cada departamento también, en vez de pedirlos por cada fila. Si una fila cambia de
 * departamento y su municipio ya no le pertenece, el municipio se vacía.
 */
export function usarGeografiaDeLaLista(ubicaciones: () => Ubicacion[]) {
  const departamentos = ref<Departamento[]>([]);
  const porDepartamento: Municipios = ref({});
  onMounted(async () => {
    departamentos.value = await apiGeografia.listarDepartamentos();
  });
  watch(
    () => ubicaciones().map((ubicacion) => ubicacion.departamentoCodigo ?? ''),
    async (codigos) => {
      await Promise.all([...new Set(codigos)].filter(Boolean).map((c) => traerMunicipios(porDepartamento, c)));
      vaciarMunicipiosQueNoCorresponden(porDepartamento, ubicaciones());
    },
    { immediate: true },
  );
  return {
    departamentos,
    municipiosDe: (codigo: string | null): Municipio[] => porDepartamento.value[codigo ?? ''] ?? [],
  };
}
