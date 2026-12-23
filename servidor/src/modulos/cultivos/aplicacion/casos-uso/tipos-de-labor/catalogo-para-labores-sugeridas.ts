import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { CatalogoDeLabores } from '../../../dominio/revision-de-labores-sugeridas.js';
import type { ConsultasRubros } from '../../puertos/consultas-rubros.js';
import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { DependenciasDeTiposDeLabor } from './dependencias-de-tipos-de-labor.js';

export interface DependenciasDeLaboresSugeridas extends Omit<DependenciasDeTiposDeLabor, 'auditoria'> {
  rubros: Pick<ConsultasRubros, 'listar'>;
  siembra: SiembraDeCatalogos;
  modulosActivos: ModulosActivosDeLaCuenta;
}

/** Siembra lo que falte y lee contra qué se comparan las listas; corre dentro de la unidad de trabajo. */
export async function catalogoDeLabores(
  { siembra, modulosActivos, consultas, rubros }: DependenciasDeLaboresSugeridas,
  operador: Operador,
): Promise<CatalogoDeLabores> {
  await siembra.ejecutar(operador);
  const conGanado = (await modulosActivos.activosPara(operador.cuentaId)).has('ganaderia');
  return { tipos: await consultas.listar(), rubros: await rubros.listar(), conGanado };
}
