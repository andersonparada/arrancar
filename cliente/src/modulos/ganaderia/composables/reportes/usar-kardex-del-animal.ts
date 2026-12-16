import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportes, type KardexDelAnimal } from '../../servicios/reportes.api';
import { etiquetasDeAnimal, tituloDeAnimal } from '../animales/filtros-del-hato';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import { usarUnidadesDeReporte } from './usar-unidades-de-reporte';
import { vistaDelKardex } from './vista-de-kardex';

/** Las líneas de papel del kárdex: quién es el animal y dónde está. */
export function lineasDelAnimal(datos: KardexDelAnimal): string[] {
  const { ficha } = datos;
  const marcas = etiquetasDeAnimal(ficha).join(', ');
  return [
    `Animal: ${tituloDeAnimal(ficha)}${ficha.nombre && ficha.arete ? ` (${ficha.nombre})` : ''}${marcas ? ` · ${marcas}` : ''}`,
    `${nombreDeCategoria(ficha.categoria)} · ${ficha.localidadNombre}`,
  ];
}

/** El kárdex de un animal (§13): se trae al abrir, se imprime y se lleva a Excel. */
export function usarKardexDelAnimal(animalId: string) {
  const avisos = usarAvisos();
  const unidades = usarUnidadesDeReporte();
  const { datos, cargando, fallo } = usarCarga(
    () => apiReportes.kardex(animalId),
    null as KardexDelAnimal | null,
    'No se pudo armar el kárdex del animal.',
  );

  async function exportar(): Promise<void> {
    try {
      guardarArchivo(await apiReportes.exportar(`kardex/${animalId}`, {}));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
    }
  }

  return {
    kardex: datos,
    cargando,
    fallo,
    vista: computed(() => (datos.value ? vistaDelKardex(datos.value, unidades.value.peso) : null)),
    lineas: computed(() => (datos.value ? lineasDelAnimal(datos.value) : [])),
    exportar,
  };
}
