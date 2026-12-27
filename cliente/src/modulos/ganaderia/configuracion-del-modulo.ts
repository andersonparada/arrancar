import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatoPorEspecie } from './composables/configuracion/valores-por-especie';
import { ESPECIES_POR_OMISION } from './composables/especies';

/** Las variables que la empresa puede cambiar y guardan un número por especie. */
const CLAVES_POR_ESPECIE = [
  'ganaderia.reproduccion.dias_para_diagnostico',
  'ganaderia.reproduccion.dias_antes_del_parto_para_secar',
  'ganaderia.categorias.dias_de_destete',
  'ganaderia.categorias.meses_hembra_de_reemplazo',
  'ganaderia.categorias.meses_macho_reproductor',
  'ganaderia.categorias.meses_de_adulto',
  'ganaderia.lotes.mortalidad_sin_causa_porcentaje',
  'ganaderia.lotes.mortalidad_sin_causa_cabezas',
];

const porClave = <T>(valor: T) => Object.fromEntries(CLAVES_POR_ESPECIE.map((clave) => [clave, valor]));

/** Editores y formatos propios de las variables de configuración de Ganadería. */
export const CONFIGURACION_DE_GANADERIA: Pick<
  DefinicionModuloCliente,
  'editoresDeConfiguracion' | 'formatosDeConfiguracion'
> = {
  editoresDeConfiguracion: porClave(() => import('./componentes/configuracion/CampoDeValoresPorEspecie.vue')),
  formatosDeConfiguracion: porClave((valor: unknown) =>
    formatoPorEspecie(valor, usarSesion().config('ganaderia.especies.habilitadas', ESPECIES_POR_OMISION)),
  ),
};
