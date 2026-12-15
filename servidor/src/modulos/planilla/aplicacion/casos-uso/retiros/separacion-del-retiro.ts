import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import {
  avisoDeSeparacion,
  conflictoDeFunciones,
  type ConflictoDeFunciones,
  type SeparacionDeFunciones,
} from '../../../dominio/pagos/reglas-de-separacion.js';
import { RECURSO_DE_RETIROS, type DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';

type Lectura = Pick<DependenciasDePagos, 'politicas' | 'bancos'>;

/**
 * Cómo se separan las funciones en este retiro: lo que dice `planilla.retiros.separacion_de_funciones`, salvo que
 * Bancos aplique su aprobación al retiro (`evaluar_aprobacion`): entonces siempre `bloquear`, como en Caja chica.
 */
export async function separacionDelRetiro(
  dependencias: Lectura,
  datos: { operador: Operador; retiro: RetiroDePlanilla },
): Promise<SeparacionDeFunciones> {
  const { operador, retiro } = datos;
  const configurada = await dependencias.politicas.separacionDeFunciones(operador);
  if (configurada === 'bloquear' || !(await dependencias.bancos.estaActivo(operador))) return configurada;
  const decision = await dependencias.bancos.evaluarAprobacion(operador, {
    tipo: retiro.forma,
    beneficiario: retiro.custodio,
    montoCentavos: retiro.montoCentavos,
    fecha: retiro.fecha,
    excluirMovimientoId: retiro.movimientoId,
  });
  return decision.aplica ? 'bloquear' : 'avisar';
}

/** El conflicto de quien actúa con el retiro, si lo tiene. */
export function conflictoDelOperador(operador: Operador, retiro: RetiroDePlanilla): ConflictoDeFunciones | null {
  return conflictoDeFunciones(retiro, operador.usuarioId);
}

/**
 * Deja constancia de que se actuó pese al conflicto (con `avisar`): auditoría permanente (`autorizar`) con el motivo, y
 * el aviso para la respuesta.
 */
export async function dejarRastroDeSeparacion(
  dependencias: Pick<DependenciasDePagos, 'auditoria'>,
  datos: { retiro: RetiroDePlanilla; conflicto: ConflictoDeFunciones | null; motivo: string | null },
): Promise<AvisoDePago[]> {
  const { retiro, conflicto, motivo } = datos;
  if (conflicto === null) return [];
  const aviso = avisoDeSeparacion(conflicto);
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_RETIROS,
    registroId: retiro.id,
    accion: 'autorizar',
    anterior: { conflicto, aviso: aviso.detalle },
    motivo,
  });
  return [aviso];
}
