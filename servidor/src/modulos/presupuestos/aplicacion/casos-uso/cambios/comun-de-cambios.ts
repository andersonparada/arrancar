/** Lo que comparten los cambios a un presupuesto aprobado: cuándo se puede, la clave de idempotencia y el rastro. */
import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RenglonVigente } from '../../../dominio/cambios.js';
import { CambioDePresupuestoRechazado, PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import type { Presupuesto } from '../../../dominio/presupuesto.js';
import { ClaveDeCambioReutilizada } from '../../errores-de-cambios.js';
import type { RenglonDto } from '../../dto/presupuesto.dto.js';
import type { DependenciasDePresupuestos } from '../presupuestos/dependencias-de-presupuestos.js';
import type { DependenciasDeRenglones } from '../renglones/dependencias-de-renglones.js';

export interface DependenciasDeCambios extends DependenciasDeRenglones, DependenciasDePresupuestos {
  /** `presupuestos.cambios.exigir_motivo` de la empresa. */
  exigirMotivo: (operador: Operador) => Promise<boolean>;
}

export interface Idempotencia {
  clave: string;
  huella: string;
}

export const vigenteDe = ({ id, mide, montoVigente }: RenglonDto): RenglonVigente => ({
  id,
  mide,
  vigenteEnCentavos: aCentavos(montoVigente),
});

export const huellaDe = (contenido: readonly unknown[]): string =>
  createHash('sha256').update(JSON.stringify(contenido)).digest('hex');

/** @throws ClaveDeCambioReutilizada si la clave ya se usó con otros datos. */
export async function yaAnotado(
  { renglones }: DependenciasDeCambios,
  idempotencia: Idempotencia | null,
): Promise<boolean> {
  const huella = idempotencia ? await renglones.huellaDeClave(idempotencia.clave) : null;
  if (huella === null) return false;
  if (huella !== idempotencia!.huella) throw new ClaveDeCambioReutilizada();
  return true;
}

interface Pedido {
  presupuesto: Presupuesto;
  motivo: string | null;
}

/** @throws CambioDePresupuestoRechazado si no está aprobado. @throws PresupuestoInvalido si falta el motivo. */
export async function exigirQueSeCambie(
  dependencias: DependenciasDeCambios,
  operador: Operador,
  { presupuesto, motivo }: Pedido,
): Promise<void> {
  if (presupuesto.instantanea().estado !== 'aprobado')
    throw new CambioDePresupuestoRechazado('Solo un presupuesto aprobado se amplía, se reduce o se traslada.');
  if (!motivo && (await dependencias.exigirMotivo(operador)))
    throw new PresupuestoInvalido('Escriba el motivo del cambio.');
}

/** La auditoría guarda cómo estaban los renglones que se tocan, no el presupuesto entero. */
export function auditarCambio(
  { auditoria }: DependenciasDeCambios,
  cambio: { presupuestoId: string; renglones: readonly RenglonDto[]; motivo: string | null },
): Promise<void> {
  const { presupuestoId, renglones, motivo } = cambio;
  return auditoria.registrar({
    recurso: 'presupuestos.presupuestos',
    registroId: presupuestoId,
    accion: 'corregir',
    anterior: { renglones },
    motivo,
  });
}
