import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { SolicitudEnCurso, SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import { exigirQuienPuedeResolver } from '../../../dominio/solicitud/resolver.js';
import type { Solicitud } from '../../../dominio/solicitud/solicitud.js';
import { puedeReenviarseDesde } from '../../motor/plazos.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { PoliticaDeEnvio } from '../../puertos/servicios-del-envio.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  solicitudes: Pick<RepositorioDeSolicitudes, 'buscar'>;
  politica: Pick<PoliticaDeEnvio, 'minutosAntesDeReenviar'>;
  auditoria: Auditoria;
  despertador: DespertadorDelEnvio;
}

interface Pedido {
  solicitudId: string;
  motivo?: string | null;
}

/** «No salió: enviarla de nuevo». El motor vuelve a consultar antes de repetir, con la misma referencia. */
export class ReenviarSolicitud {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, { solicitudId, motivo = null }: Pedido): Promise<void> {
    const { unidadDeTrabajo, bandeja, auditoria, despertador, politica } = this.dependencias;
    const margen = await politica.minutosAntesDeReenviar(operador);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await this.exigirSinRespuesta(solicitudId, margen);
      const personas = await bandeja.personasDeLaEmpresa();
      exigirQuienPuedeResolver({ ...operador, solicitadaPor: anterior.solicitadaPor, personas, motivo });
      await bandeja.autorizarReenvio(solicitudId, operador.usuarioId);
      await auditoria.registrar({
        recurso: RECURSO_DE_SOLICITUDES,
        registroId: solicitudId,
        accion: 'confirmar',
        anterior,
        motivo,
      });
      despertador.despertar();
    });
  }

  private async exigirSinRespuesta(solicitudId: string, margen: number): Promise<Solicitud> {
    const solicitud = await this.dependencias.solicitudes.buscar(solicitudId);
    if (!solicitud) throw new RecursoNoEncontrado('La solicitud');
    if (solicitud.estado !== 'en_revision' || solicitud.motivoDeRevision !== 'sin_respuesta') {
      throw new SolicitudYaResuelta('Solo se reenvía lo que quedó sin respuesta del certificador.');
    }
    if (puedeReenviarseDesde(solicitud.enviadaEn, margen) > new Date()) {
      throw new SolicitudEnCurso(`Espere ${margen} minutos desde el último envío antes de repetirlo.`);
    }
    return solicitud;
  }
}
