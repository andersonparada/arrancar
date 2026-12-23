import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { Contrato } from '../../../dominio/contrato.js';
import type { ConsultasContratos, ReferenciasDeContratos, RepositorioContratos } from '../../puertos/contratos.js';
import type { LecturaDeRamas } from '../../puertos/ramas-de-parcelas.js';
import type { ConsultasCuotas, RepositorioCuotas } from '../../puertos/cuotas.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

/** Lo que usan los casos de uso de los contratos: lo de las parcelas (sus usos, avisos y auditoría) y lo propio. */
export interface DependenciasDeContratos extends DependenciasDeParcelas {
  contratos: RepositorioContratos;
  consultasDeContratos: ConsultasContratos;
  referencias: ReferenciasDeContratos;
  /** Los árboles de parcelas: un contrato de un terreno cubre sus divisiones. */
  ramas: LecturaDeRamas;
  cuotas: RepositorioCuotas;
  consultasDeCuotas: ConsultasCuotas;
  correlativos: Correlativos;
  modulosActivos: ModulosActivosDeLaCuenta;
}

/** La clave del correlativo de los contratos (`core.correlativos`). */
export const CLAVE_DE_CONTRATOS = 'parcelas.contratos';

/** El recurso de la auditoría de los contratos. */
export const RECURSO_DE_CONTRATOS = 'parcelas.contratos';

/**
 * El contrato, con su fila bloqueada hasta el final de la transacción.
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve (empresa o localidad ajena).
 */
export async function contratoExistente(
  contratos: Pick<RepositorioContratos, 'buscarBloqueando'>,
  id: string,
): Promise<Contrato> {
  const contrato = await contratos.buscarBloqueando(Identificador.desde(id));
  if (!contrato) throw new RecursoNoEncontrado('El contrato');
  return contrato;
}
