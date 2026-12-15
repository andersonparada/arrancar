import { ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiGeografia } from '@/modulos/core/servicios/geografia.api';
import { apiTrabajadores, type FichaDeTrabajador } from '../../servicios/trabajadores.api';
import { textoDeVecindad } from './referencias-de-trabajadores';

/** «Municipio, Departamento» de la vecindad de la persona (dos consultas al catálogo; si fallan, no se muestra). */
async function nombreDeLaVecindad(departamento: string, municipio: string): Promise<string | null> {
  try {
    const [departamentos, municipios] = await Promise.all([
      apiGeografia.listarDepartamentos(),
      apiGeografia.listarMunicipios(departamento),
    ]);
    return textoDeVecindad(
      municipios.find((m) => m.codigo === municipio)?.nombre ?? null,
      departamentos.find((d) => d.codigo === departamento)?.nombre ?? null,
    );
  } catch {
    return null;
  }
}

/** Trae la ficha y el nombre de la vecindad de la persona. */
export function usarCargaDeLaFicha(trabajadorId: string) {
  const ficha = ref<FichaDeTrabajador | null>(null);
  const vecindad = ref<string | null>(null);
  const carga = usarCarga(
    async () => {
      ficha.value = await apiTrabajadores.obtener(trabajadorId);
      const { vecindadDepartamentoCodigo: d, vecindadMunicipioCodigo: m } = ficha.value.trabajador;
      vecindad.value = await nombreDeLaVecindad(d, m);
      return ficha.value;
    },
    null,
    'No se pudo cargar al trabajador.',
  );
  return { ficha, vecindad, cargando: carga.cargando, fallo: carga.fallo, recargar: carga.cargar };
}
