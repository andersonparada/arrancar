import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Castigo } from '../../../dominio/castigo.js';
import { CastigoNoVigente } from '../../../dominio/errores-de-castigos.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { castigoDto, type CastigoDto, type EntornoDelAviso } from '../../dto/castigo.dto.js';
import type { DependenciasDeCastigos } from './dependencias-de-castigos.js';

type Lectura = Pick<DependenciasDeCastigos, 'lecturas' | 'castigos' | 'empresa'>;

/** El castigo con sus recuperaciones y avisos. @throws RecursoNoEncontrado */
export async function leerCastigo(piezas: Lectura, operador: Operador, id: string): Promise<CastigoDto> {
  const castigo = await piezas.lecturas.buscar(id);
  if (!castigo) throw new RecursoNoEncontrado('El castigo');
  const recuperaciones = await piezas.castigos.recuperaciones([id]);
  return castigoDto(castigo, recuperaciones, await entornoDelAviso(piezas, operador));
}

export async function entornoDelAviso(
  { empresa }: Pick<DependenciasDeCastigos, 'empresa'>,
  operador: Operador,
): Promise<EntornoDelAviso> {
  return {
    inscrita: await empresa.estaInscrita(operador.empresaId),
    libroDeComprasActivo: await empresa.libroDeComprasActivo(operador.cuentaId),
  };
}

export interface CastigoBloqueado {
  castigo: Castigo;
  documento: DocumentoPorCobrar;
}

/**
 * Bloquea primero el cargo y luego el castigo (el mismo orden en todo caso de uso, para no trabarse) y exige que el
 * castigo siga vigente.
 * @throws RecursoNoEncontrado, CastigoNoVigente
 */
export async function bloquearCastigoVigente(
  piezas: Pick<DependenciasDeCastigos, 'castigos' | 'documentos'>,
  id: string,
): Promise<CastigoBloqueado> {
  const previo = await piezas.castigos.buscar(id);
  if (!previo) throw new RecursoNoEncontrado('El castigo');
  const documento = await piezas.documentos.buscarPorId(previo.cargoId, true);
  const castigo = await piezas.castigos.bloquear(id);
  if (!documento || !castigo) throw new RecursoNoEncontrado('El castigo');
  if (castigo.estado !== 'vigente') throw new CastigoNoVigente();
  return { castigo, documento };
}

/** Lo que el cargo todavía debe, en centavos. @throws RecursoNoEncontrado */
export async function saldoDelCargo(
  { consultas }: Pick<DependenciasDeCastigos, 'consultas'>,
  cargoId: string,
): Promise<number> {
  const fila = await consultas.buscar(cargoId);
  if (!fila) throw new RecursoNoEncontrado('El documento');
  return fila.saldoCentavos;
}
