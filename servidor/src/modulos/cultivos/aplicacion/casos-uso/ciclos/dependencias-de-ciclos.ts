import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { ConversorDeSuperficies } from '../../conversor-de-superficies.js';
import type { SolicitudDeParcelaDeCiclo } from '../../dto/ciclo.dto.js';
import type { ConsultasCiclos, RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ContratosDeRenta } from '../../puertos/renta-en-especie.js';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';
import type { ValidadorDeAreaSembrada } from '../../validador-de-area-sembrada.js';
import type { LectorDeTierraSembrada } from '../../lector-de-tierra-sembrada.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';

/** Lo que usan los casos de uso de los ciclos. */
export interface DependenciasDeCiclos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  repositorio: RepositorioCiclos;
  consultas: ConsultasCiclos;
  referencias: ReferenciasDeSiembras;
  conversor: ConversorDeSuperficies;
  validador: ValidadorDeAreaSembrada;
  tierra: Pick<LectorDeTierraSembrada, 'de'>;
  contratos: ContratosDeRenta;
}

/**
 * El ciclo, con su fila bloqueada hasta el fin de la transacción.
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve (empresa o localidad ajena).
 */
export async function cicloExistente(repositorio: RepositorioCiclos, id: string): Promise<Ciclo> {
  const ciclo = await repositorio.buscarBloqueando(Identificador.desde(id));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  return ciclo;
}

/**
 * El ciclo sin bloquear su fila: para lo que solo lee y no escribe nada.
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve (empresa o localidad ajena).
 */
export async function cicloParaLeer(repositorio: RepositorioCiclos, id: string): Promise<Ciclo> {
  const ciclo = await repositorio.buscar(Identificador.desde(id));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  return ciclo;
}

/** Convierte las parcelas escritas (cantidad con su unidad) en las que guarda el ciclo. */
export async function parcelasConvertidas(
  conversor: ConversorDeSuperficies,
  operador: Operador,
  { parcelas, esAsociado }: { parcelas: readonly SolicitudDeParcelaDeCiclo[]; esAsociado: boolean },
): Promise<ParcelaDeCiclo[]> {
  const convertidas: ParcelaDeCiclo[] = [];
  for (const parcela of parcelas) convertidas.push(await conversor.parcelaDeCiclo(operador, parcela, esAsociado));
  return convertidas;
}

/** El pedido de comprobación de área de un ciclo (con sus parcelas ya convertidas). */
export function pedidoDeAreaDe(ciclo: Ciclo, parcelas: readonly ParcelaDeCiclo[]) {
  const { id, localidadId, clase, asociadoACicloId } = ciclo.instantanea();
  return {
    localidadId,
    clase,
    rango: ciclo.rango(),
    asociadoACicloId,
    parcelas: parcelas.map(({ parcelaId, areaSembradaCentesimas }) => ({
      parcelaId,
      areaCentesimas: areaSembradaCentesimas,
    })),
    excluirCicloId: id.valor,
  };
}
