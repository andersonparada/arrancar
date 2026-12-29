import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Lote } from '../../../dominio/lote.js';
import { exigirPonedoras } from '../../../dominio/ponedoras.js';
import { anotaHuevos, RegistroDiario } from '../../../dominio/registro-diario.js';
import type { RegistroDiarioAnotadoDto, SolicitudDeRegistroDiario } from '../../dto/registro-diario.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { exigirFechaDelLote, lotesBloqueados, vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { RegistrarMuertes } from '../movimientos-de-lote/registrar-muertes.js';
import { anularRegistro } from './anulacion-de-un-registro.js';
import { registroExistente, type DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';
import { aDtoDeRegistro } from './muertes-de-la-captura.js';
import { reintentoDelRegistro } from './reintento-del-registro.js';

const MOTIVO_DE_LA_CORRECCION = 'Corregido con otra anotación';

interface Captura {
  loteId: string;
  solicitud: SolicitudDeRegistroDiario;
}

export class RegistrarRegistroDiario {
  constructor(private readonly dependencias: DependenciasDeRegistrosDiarios) {}

  /**
   * Anota una recogida de un lote y, en la misma transacción, sus muertes y descartes en el libro. Con `corrigeA` anula
   * antes ese registro. Si las muertes piden causa no se guarda nada.
   * @throws AccesoDenegado si hay muertes sin poder anotarlas, o se corrige sin poder anular.
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia,
   *   AnteriorAUnTraslado, LoteSinPonedoras, RegistroDiarioInvalido, MortalidadPideCausa, SaldoDeLoteInsuficiente o
   *   ClaveDeCapturaReutilizada.
   */
  ejecutar(operador: Operador, captura: Captura): Promise<RegistroDiarioAnotadoDto> {
    const { unidadDeTrabajo, movimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.exigirPermisos(operador, captura.solicitud);
      const [lote] = await lotesBloqueados(this.dependencias, [captura.loteId]);
      const previo = await reintentoDelRegistro(this.dependencias, operador, captura);
      const registro = previo ?? (await this.anotar(operador, lote!, captura.solicitud));
      const libro = await movimientos.delLote(captura.loteId);
      return { registro: aDtoDeRegistro(registro, libro), repetido: previo !== null };
    });
  }

  private async exigirPermisos(operador: Operador, solicitud: SolicitudDeRegistroDiario): Promise<void> {
    const { permisos } = this.dependencias;
    const conMuertes = solicitud.muertes + solicitud.descartes > 0;
    if (conMuertes && !(await permisos.tiene(operador, 'ganaderia.muertes.crear')))
      throw new AccesoDenegado('No tiene permiso para anotar muertes.');
    if (solicitud.corrigeA && !(await permisos.tiene(operador, 'ganaderia.registros-diarios.anular')))
      throw new AccesoDenegado('No tiene permiso para corregir: hay que anular la anotación anterior.');
  }

  private async anotar(operador: Operador, lote: Lote, solicitud: SolicitudDeRegistroDiario): Promise<RegistroDiario> {
    const loteId = lote.id.valor;
    const corregido = solicitud.corrigeA ? await this.anularElAnterior(operador, loteId, solicitud.corrigeA) : null;
    await exigirFechaDelLote(operador, this.dependencias, { lote, fecha: solicitud.fecha });
    if (anotaHuevos(solicitud)) {
      const libro = vigentes(await this.dependencias.movimientos.delLote(loteId));
      exigirPonedoras({ especie: lote.instantanea().especie, libro }, solicitud.fecha);
    }
    // Corregir sin cambiar el día conserva la finca: el lote pudo viajar a otra ese mismo día.
    const localidadId = corregido?.fecha === solicitud.fecha ? corregido.localidadId : lote.instantanea().localidadId;
    const registro = this.nuevo(operador, { loteId, localidadId }, solicitud);
    if (!(await this.dependencias.registros.agregar(registro))) throw new ClaveDeCapturaReutilizada();
    if (solicitud.muertes + solicitud.descartes > 0)
      await new RegistrarMuertes(this.dependencias).ejecutar(operador, { loteId, solicitud });
    return registro;
  }

  private nuevo(
    operador: Operador,
    lugar: { loteId: string; localidadId: string },
    solicitud: SolicitudDeRegistroDiario,
  ): RegistroDiario {
    const { fecha, huevosBuenos, huevosSucios, huevosRotos, alimentoKg, observaciones, claveDeCaptura } = solicitud;
    return RegistroDiario.registrar(Identificador.desde(operador.empresaId), {
      ...{ fecha, huevosBuenos, huevosSucios, huevosRotos, alimentoKg, observaciones, claveDeCaptura },
      ...lugar,
    });
  }

  /** @returns lo que se anotó en el que se corrige. */
  private async anularElAnterior(operador: Operador, loteId: string, registroId: string) {
    const registro = await registroExistente(this.dependencias.registros, registroId);
    // Solo se corrige uno del mismo lote, que es el que está bloqueado.
    if (registro.instantanea().loteId !== loteId) throw new RecursoNoEncontrado('La anotación');
    await anularRegistro(this.dependencias, operador, { registro, motivo: MOTIVO_DE_LA_CORRECCION });
    return registro.instantanea();
  }
}
