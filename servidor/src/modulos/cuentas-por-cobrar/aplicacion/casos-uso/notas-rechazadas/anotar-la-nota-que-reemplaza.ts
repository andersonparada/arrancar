import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../core/compartido/dominio/fecha-local.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { esDeDebito } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { DependenciasDeNotasRechazadas } from '../../apoyo/notas-rechazadas/dependencias.js';
import { registrarEnElLibro } from '../../apoyo/notas-rechazadas/registrar-la-que-reemplaza.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';

/**
 * La respuesta del certificador a la nota que se pidió de nuevo. Responde si era una de esas: las demás las atiende
 * quien pidió la nota. Repetir el aviso no repite nada.
 */
export class AnotarLaNotaQueReemplaza extends CasoDeUsoConFuncion<SolicitudResuelta, boolean> {
  readonly requisito = segunLaOperacion('Anota la nota que ya se pidió al certificador.');

  constructor(private readonly dependencias: DependenciasDeNotasRechazadas) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, aviso: SolicitudResuelta): Promise<boolean> {
    if (aviso.operacion !== 'emitir') return false;
    const nota = await this.dependencias.rechazadas.deLaNueva(aviso.solicitudId);
    if (!nota) return false;
    if (!nota.nuevaCertificacionId) await this.anotar(operador, nota, aviso);
    aviso.acusarRecibo();
    return true;
  }

  private async anotar(operador: Operador, nota: NotaRechazadaGuardada, aviso: SolicitudResuelta): Promise<void> {
    const { rechazadas } = this.dependencias;
    if (aviso.resultado === 'rechazada') {
      await rechazadas.anotar(nota.id, { nuevaSolicitudId: null, errorDeLaNueva: aviso.motivoDeRechazo });
      return;
    }
    const fechaDeEmision = fechaLocalEn(aviso.dte!.emitidoEn, ZONA_HORARIA_POR_OMISION);
    const registrada = await registrarEnElLibro(this.dependencias, operador, { nota, aviso, fechaDeEmision });
    const certificacionId = await this.certificar(operador, nota, { aviso, fechaDeEmision, ...registrada });
    await rechazadas.anotar(nota.id, { nuevaCertificacionId: certificacionId });
    await this.apuntarAlaNueva(nota, certificacionId);
  }

  private certificar(
    operador: Operador,
    nota: NotaRechazadaGuardada,
    datos: { aviso: SolicitudResuelta; fechaDeEmision: string; serie: string; numero: string; documentoId: string },
  ): Promise<string> {
    const { aviso, fechaDeEmision, serie, numero, documentoId } = datos;
    const dte = aviso.dte!;
    const automatica = aviso.captura === 'automatica';
    return this.dependencias.certificaciones.registrarDelCertificador({
      ...{ origen: nota.origen, empresaId: operador.empresaId, solicitudId: aviso.solicitudId },
      ...{ captura: aviso.captura, tipoDte: esDeDebito(nota.tipoDte) ? 'NDEB' : nota.tipoDte },
      verificacion: automatica ? 'verificado' : 'sin_verificar',
      verificadoEn: automatica ? aviso.certificadoEn : null,
      ...{ autorizacion: aviso.autorizacion!, serie, numero, fechaDeEmision, documentoDeLibroId: documentoId },
      ...{ emitidoEn: dte.emitidoEn, certificadoEn: aviso.certificadoEn!, nitDelEmisor: dte.nitDelEmisor },
      codigoDeEstablecimiento: Number(dte.codigoDeEstablecimiento),
      ...{ nitDelCertificador: aviso.nitDelCertificador!, nombreDelCertificador: aviso.nombreDelCertificador },
      xmlArchivoId: aviso.xmlArchivoId!,
    });
  }

  /** La nota de venta y el trámite siguen a la certificación que vale. */
  private async apuntarAlaNueva({ origen, origenId }: NotaRechazadaGuardada, certificacionId: string): Promise<void> {
    const { notas, tramites } = this.dependencias;
    if (origen === 'nota_de_venta') await notas.anotar(origenId, { estado: 'hecha', certificacionId });
    else await tramites.anotar(origenId, { certificacionId });
  }
}
