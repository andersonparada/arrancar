import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DuenoDeSolicitud } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { SolicitudEnCurso } from '../../../dominio/solicitud/errores.js';
import type { Solicitud } from '../../../dominio/solicitud/solicitud.js';
import type { DuenoDeLaSolicitud, RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import { RECURSO_DE_SOLICITUDES } from './recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: RepositorioDeSolicitudes;
  auditoria: Auditoria;
}

const YA_CERTIFICADA =
  'La factura ya está certificada y falta registrarla: espere a que se registre y anule la venta con su factura.';
const RECHAZO_SIN_ANOTAR = 'El certificador la rechazó y todavía se está anotando: espere un momento.';

/**
 * Lo que un documento deja atrás cuando se corrige o se anula sin factura: su solicitud que no ha salido se cancela y
 * sus rechazadas dejan de pedir atención. Lo que ya salió, o pudo salir, se resuelve primero.
 */
export class CerrarSolicitudDelDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws SolicitudEnCurso */
  ejecutar(
    operador: Operador,
    { recurso, documentoId, operacion = 'emitir' }: DuenoDeSolicitud & { operacion?: 'emitir' | 'anular' },
  ): Promise<{ reemplazaAId: string | null }> {
    const dueno = { recursoDueno: recurso, documentoDuenoId: documentoId, operacion };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cancelada = await this.cancelarLaViva(dueno);
      // Después de mirar la viva: si el certificador la rechazó entre una lectura y otra, aquí ya se ve.
      if (await this.dependencias.solicitudes.hayRechazoSinEntregar(dueno)) {
        throw new SolicitudEnCurso(RECHAZO_SIN_ANOTAR);
      }
      const rechazada = await this.dependencias.solicitudes.atenderRechazadas(dueno);
      return { reemplazaAId: cancelada ?? rechazada };
    });
  }

  private async cancelarLaViva(dueno: DuenoDeLaSolicitud): Promise<string | null> {
    const viva = await this.dependencias.solicitudes.viva(dueno);
    if (!viva) return null;
    if (!(await this.dependencias.solicitudes.cancelarSiPendiente(viva.id))) throw enCurso(viva);
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_SOLICITUDES, registroId: viva.id, accion: 'anular', anterior: viva },
    });
    return viva.id;
  }
}

const enCurso = ({ estado }: Solicitud) => new SolicitudEnCurso(estado === 'certificada' ? YA_CERTIFICADA : undefined);
