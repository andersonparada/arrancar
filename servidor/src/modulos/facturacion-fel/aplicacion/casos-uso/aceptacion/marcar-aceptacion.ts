import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { exigirQueNoSeaSoporte } from '../../../dominio/solicitud/resolver.js';
import type { AvisosDeAceptacion } from '../../puertos/avisos-de-aceptacion.js';
import type { RepositorioDeAceptacion, SolicitudPorMarcar } from '../../puertos/repositorio-de-aceptacion.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

export interface DependenciasDeAceptacion {
  unidadDeTrabajo: UnidadDeTrabajo;
  aceptacion: RepositorioDeAceptacion;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  avisos: AvisosDeAceptacion;
  auditoria: Auditoria;
}

export interface Marca {
  aceptacion: 'aceptada' | 'rechazada';
  motivo: string | null;
}

/** Deja la marca, avisa a su dueño (que reacciona en la misma transacción) y audita. */
export async function marcarYAvisar(
  { aceptacion: repositorio, avisos, auditoria }: DependenciasDeAceptacion,
  operador: Operador,
  { solicitud, marca }: { solicitud: SolicitudPorMarcar; marca: Marca },
): Promise<void> {
  const { solicitudId, recursoDueno, documentoDuenoId } = solicitud;
  await repositorio.marcar(solicitudId, marca);
  await avisos.resuelta(operador, {
    ...{ solicitudId, recurso: recursoDueno, documentoId: documentoDuenoId },
    aceptacion: marca.aceptacion,
  });
  await auditoria.registrar({
    ...{ recurso: RECURSO_DE_SOLICITUDES, registroId: solicitudId, accion: 'corregir' },
    ...{ motivo: marca.motivo ?? `La SAT: ${marca.aceptacion}`, anterior: { aceptacion: 'sin_confirmar' } },
  });
}

/** «La SAT la aceptó» o «La SAT la rechazó», dicho por una persona que lo vio en la Agencia Virtual. */
export class MarcarAceptacion {
  constructor(private readonly dependencias: DependenciasDeAceptacion) {}

  /** @throws RecursoNoEncontrado si no está por confirmar; SoporteNoActuaPorLaEmpresa. */
  ejecutar(operador: Operador, { solicitudId, ...marca }: Marca & { solicitudId: string }): Promise<void> {
    const { unidadDeTrabajo, aceptacion, conexiones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = await aceptacion.tomar(solicitudId);
      if (!solicitud) throw new RecursoNoEncontrado('La solicitud por confirmar');
      exigirQueNoSeaSoporte(operador, (await conexiones.consultar(solicitud.conexionId))!);
      await marcarYAvisar(this.dependencias, operador, { solicitud, marca });
    });
  }
}
