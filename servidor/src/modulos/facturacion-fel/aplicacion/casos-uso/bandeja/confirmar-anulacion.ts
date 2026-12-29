import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type {
  DocumentoRevisado,
  DocumentosProtegidos,
} from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import {
  exigirQueNoSeaSoporte,
  exigirQuienPuedeResolver,
  PERMISO_DE_RESOLVER,
} from '../../../dominio/solicitud/resolver.js';
import type { Solicitud } from '../../../dominio/solicitud/solicitud.js';
import { darPorAnulada } from '../../certificar-solicitud.js';
import { cambiarConMiToma } from '../../motor/dependencias.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { QuienesResuelven } from '../../puertos/quienes-resuelven.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDelEnvio, Tomada } from '../../puertos/repositorio-del-envio.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: Pick<RepositorioDeBandeja, 'tomarParaResolver'>;
  envio: RepositorioDelEnvio;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  constancias: Pick<DocumentosProtegidos, 'revisar' | 'guardarRevisado'>;
  auditoria: Auditoria;
  resuelven: QuienesResuelven;
  despertador: DespertadorDelEnvio;
}

interface Pedido {
  solicitudId: string;
  constancia: { contenido: Buffer; nombre: string | null };
  motivo?: string | null | undefined;
}

interface Confirmacion {
  operador: Operador;
  tomada: Tomada;
  revisada: DocumentoRevisado;
  motivo: string | null;
  conPermisoDeResolver: readonly string[];
}

/**
 * «Sí se anuló»: la anulación quedó sin respuesta y una persona distinta de quien la pidió trae la constancia (§8.4-7).
 * Desde aquí sigue el mismo camino que si hubiera contestado el certificador: se le avisa al dueño del documento.
 */
export class ConfirmarAnulacionConConstancia {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws SolicitudYaResuelta, NadieResuelveLoSuyo, FaltaElMotivo, SoporteNoActuaPorLaEmpresa o las del archivo. */
  async ejecutar(operador: Operador, { solicitudId, constancia, motivo = null }: Pedido): Promise<void> {
    const { unidadDeTrabajo, bandeja, constancias, resuelven, despertador } = this.dependencias;
    const conPermisoDeResolver = await resuelven.conElPermiso(operador.empresaId, PERMISO_DE_RESOLVER);
    // Fuera de la unidad de trabajo: revisar un PDF tarda.
    const revisada = await constancias.revisar(operador, constancia.contenido, constancia.nombre);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const tomada = await bandeja.tomarParaResolver(solicitudId);
      if (tomada?.operacion !== 'anular') throw new SolicitudYaResuelta();
      await this.confirmar({ operador, tomada, revisada, motivo, conPermisoDeResolver });
      despertador.despertar();
    });
  }

  private async confirmar({ operador, tomada, revisada, motivo, conPermisoDeResolver }: Confirmacion): Promise<void> {
    const { envio, constancias } = this.dependencias;
    const solicitud = (await envio.buscar(tomada.id))!;
    const autoaprobada = await this.exigirQuienPuede(operador, solicitud, { motivo, conPermisoDeResolver });
    const duena = { recursoDueno: RECURSO_DE_SOLICITUDES };
    const archivo = await constancias.guardarRevisado(operador, revisada, duena);
    const por = 'una persona, con la constancia';
    const cambios = await darPorAnulada(this.dependencias, { solicitud, por, motivo });
    const resuelta = { pdfArchivoId: archivo.id, captura: 'manual' as const, autoaprobada };
    await cambiarConMiToma(envio, tomada, { ...cambios, ...resuelta, soltar: true });
    await this.auditar({ ...solicitud, autoaprobada }, motivo);
  }

  private async exigirQuienPuede(
    operador: Operador,
    { conexionId, solicitadaPor }: Solicitud,
    datos: Pick<Confirmacion, 'motivo' | 'conPermisoDeResolver'>,
  ): Promise<boolean> {
    exigirQueNoSeaSoporte(operador, (await this.dependencias.conexiones.consultar(conexionId))!);
    return exigirQuienPuedeResolver({ ...operador, solicitadaPor, ...datos });
  }

  private async auditar(anterior: Solicitud & { autoaprobada: boolean }, motivo: string | null): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_SOLICITUDES,
      registroId: anterior.id,
      accion: 'confirmar',
      anterior,
      motivo,
    });
  }
}
