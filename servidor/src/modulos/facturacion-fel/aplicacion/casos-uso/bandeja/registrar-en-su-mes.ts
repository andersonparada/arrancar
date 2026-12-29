import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import { exigirQueNoSeaSoporte } from '../../../dominio/solicitud/resolver.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  auditoria: Auditoria;
  despertador: DespertadorDelEnvio;
}

/**
 * La factura está certificada y su mes ya se declaró: se registra en ese mes, nunca en otro, con un motivo y sabiendo
 * que hay que rectificar la declaración (§8.2).
 */
export class RegistrarEnSuMes {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws SolicitudYaResuelta o SoporteNoActuaPorLaEmpresa */
  ejecutar(operador: Operador, { solicitudId, motivo }: { solicitudId: string; motivo: string }): Promise<void> {
    const { unidadDeTrabajo, bandeja, auditoria, despertador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fila = await bandeja.buscar(solicitudId);
      if (!fila) throw new SolicitudYaResuelta();
      exigirQueNoSeaSoporte(operador, fila);
      const hecha = await bandeja.declararElMes(solicitudId, { usuarioId: operador.usuarioId, motivo });
      if (!hecha) throw new SolicitudYaResuelta();
      const rastro = { recurso: RECURSO_DE_SOLICITUDES, registroId: solicitudId, anterior: fila, motivo };
      await auditoria.registrar({ ...rastro, accion: 'confirmar' });
      despertador.despertar();
    });
  }
}
