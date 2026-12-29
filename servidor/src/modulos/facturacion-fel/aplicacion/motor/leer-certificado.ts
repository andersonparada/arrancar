import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { archivarCertificacion } from '../certificar-solicitud.js';
import { RECURSO_DE_SOLICITUDES } from '../casos-uso/solicitudes/recurso.js';
import type { Certificado } from '../puertos/certificador-fel.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import { revisarXmlCertificado } from '../revisar-xml-certificado.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import type { Llamada } from './preparar-llamada.js';
import { proximoIntento } from './plazos.js';

/** De «recibida» a «certificada»: ya no se envía nada, solo se lee, se compara y se archiva. */
export class LectorDeCertificados {
  constructor(private readonly dependencias: DependenciasDelMotor) {}

  async leer(tomada: Tomada, llamada: Llamada): Promise<void> {
    const guardada = await this.dependencias.unidadDeTrabajo.ejecutar(llamada.operador, () =>
      this.dependencias.envio.respuesta(tomada),
    );
    const leido = guardada ? llamada.certificador.leerCertificado(guardada) : null;
    if (tomada.operacion === 'anular') return this.anulada(tomada, llamada, leido?.xml ?? null);
    const xml = leido?.xml ?? (await this.pedirDeNuevo(tomada, llamada));
    if (xml === undefined) return;
    await this.certificar(tomada, llamada, xml);
  }

  /** `undefined`: no se pudo preguntar y se intenta después. `null`: no hay XML que leer. */
  private async pedirDeNuevo(tomada: Tomada, llamada: Llamada): Promise<Buffer | null | undefined> {
    const { certificador, solicitud, acceso, operador } = llamada;
    if (!certificador.capacidades.consultaPorReferencia) return null;
    const resultado = await certificador.consultar(solicitud.id, acceso);
    if (resultado.resultado === 'certificado') return (resultado as Certificado).xml;
    const minutos = await this.dependencias.politica.minutosEntreIntentos(operador);
    const intentos = solicitud.intentos + 1;
    await this.cambiar(tomada, llamada, {
      intentos,
      proximoIntentoEn: proximoIntento(new Date(), { minutos, intentos }),
      soltar: true,
    });
    return undefined;
  }

  private async certificar(tomada: Tomada, llamada: Llamada, xml: Buffer | null): Promise<void> {
    const { operador, solicitud, envio: pedido, conexion } = llamada;
    const { autorizacion } = solicitud;
    const documento = pedido.documento as DocumentoNeutral;
    const revision = xml
      ? revisarXmlCertificado(this.dependencias.lector, { ...llamada, documento, xml, autorizacion })
      : { motivo: 'ilegible' as const };
    if ('motivo' in revision) {
      const campos = 'campos' in revision ? revision.campos : null;
      const cambios = { estado: 'en_revision' as const, motivoDeRevision: revision.motivo };
      return this.cambiar(tomada, llamada, { ...cambios, camposConDiferencias: campos, soltar: true });
    }
    await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const datos = { operador, solicitud, ...revision, xml: xml! };
      const cambios = await archivarCertificacion(this.dependencias, { ...datos, esDePractica: conexion.esDePractica });
      await cambiarConMiToma(this.dependencias.envio, tomada, cambios);
      await this.dependencias.envio.liberarRespuestas(tomada);
      await cambiarConMiToma(this.dependencias.envio, tomada, { soltar: true });
    });
  }

  /** La anulación no trae autorización propia: basta con que el certificador la haya aceptado. */
  private async anulada(tomada: Tomada, llamada: Llamada, xml: Buffer | null): Promise<void> {
    const { operador, solicitud } = llamada;
    const { unidadDeTrabajo, envio, archivos, auditoria } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const ahora = new Date();
      const nombre = `anulacion-${solicitud.id}.xml`;
      const guardado =
        xml && (await archivos.guardar(operador, { contenido: xml, nombre, recursoDueno: solicitud.recursoDueno! }));
      await envio.marcarAnulada(solicitud.solicitudAnuladaId!, ahora);
      await auditoria.registrar({
        recurso: RECURSO_DE_SOLICITUDES,
        registroId: solicitud.solicitudAnuladaId!,
        accion: 'anular',
        anterior: { anulacion: solicitud.id, por: 'el sistema, a petición de quien la pidió' },
      });
      await cambiarConMiToma(envio, tomada, {
        estado: 'certificada',
        certificadoEn: ahora,
        anuladoEn: ahora,
        ...(guardado ? { xmlArchivoId: guardado.id } : {}),
        proximoIntentoEn: ahora,
        soltar: true,
      });
    });
  }

  private cambiar(tomada: Tomada, { operador }: Llamada, cambios: Parameters<typeof cambiarConMiToma>[2]) {
    const { unidadDeTrabajo, envio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => cambiarConMiToma(envio, tomada, cambios));
  }
}
