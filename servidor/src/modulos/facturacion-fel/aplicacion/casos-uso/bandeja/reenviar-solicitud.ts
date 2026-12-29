import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { SolicitudEnCurso, SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import {
  exigirQueNoSeaSoporte,
  exigirQuienPuedeResolver,
  PERMISO_DE_RESOLVER,
} from '../../../dominio/solicitud/resolver.js';
import type { Solicitud } from '../../../dominio/solicitud/solicitud.js';
import { puedeReenviarseDesde } from '../../motor/plazos.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { QuienesResuelven } from '../../puertos/quienes-resuelven.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { PoliticaDeEnvio } from '../../puertos/servicios-del-envio.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  solicitudes: Pick<RepositorioDeSolicitudes, 'buscar'>;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  resuelven: QuienesResuelven;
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
    const { unidadDeTrabajo, despertador, politica, resuelven } = this.dependencias;
    const margen = await politica.minutosAntesDeReenviar(operador);
    const conPermisoDeResolver = await resuelven.conElPermiso(operador.empresaId, PERMISO_DE_RESOLVER);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await this.exigirSinRespuesta(solicitudId, margen);
      await this.exigirQueActueLaEmpresa(operador, anterior);
      const quien = { ...operador, solicitadaPor: anterior.solicitadaPor, conPermisoDeResolver, motivo };
      const autoaprobada = exigirQuienPuedeResolver(quien);
      await this.autorizar(operador, { anterior: { ...anterior, autoaprobada }, motivo });
      despertador.despertar();
    });
  }

  private async exigirQueActueLaEmpresa(operador: Operador, { conexionId }: Solicitud): Promise<void> {
    exigirQueNoSeaSoporte(operador, (await this.dependencias.conexiones.consultar(conexionId))!);
  }

  private async autorizar(
    { usuarioId }: Operador,
    { anterior, motivo }: { anterior: Solicitud & { autoaprobada: boolean }; motivo: string | null },
  ): Promise<void> {
    const { bandeja, auditoria } = this.dependencias;
    const pedido = { usuarioId, autoaprobada: anterior.autoaprobada };
    if (!(await bandeja.autorizarReenvio(anterior.id, pedido))) throw new SolicitudYaResuelta();
    await auditoria.registrar({
      recurso: RECURSO_DE_SOLICITUDES,
      registroId: anterior.id,
      accion: 'confirmar',
      anterior,
      motivo,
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
