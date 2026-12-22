import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { formatoPorEspecie } from './composables/configuracion/valores-por-especie';

/** Las variables que la empresa puede cambiar y guardan un número por especie. */
const CLAVES_POR_ESPECIE = [
  'ganaderia.reproduccion.dias_para_diagnostico',
  'ganaderia.reproduccion.dias_antes_del_parto_para_secar',
  'ganaderia.categorias.dias_de_destete',
  'ganaderia.categorias.meses_hembra_de_reemplazo',
  'ganaderia.categorias.meses_macho_reproductor',
];

const porClave = <T>(valor: T) => Object.fromEntries(CLAVES_POR_ESPECIE.map((clave) => [clave, valor]));

/** Editores y formatos propios de las variables de configuración de Ganadería. */
export const CONFIGURACION_DE_GANADERIA: Pick<
  DefinicionModuloCliente,
  'editoresDeConfiguracion' | 'formatosDeConfiguracion'
> = {
  editoresDeConfiguracion: porClave(() => import('./componentes/configuracion/CampoDeValoresPorEspecie.vue')),
  formatosDeConfiguracion: porClave(formatoPorEspecie),
};
