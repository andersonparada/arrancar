import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { DescuentoConAplicaciones, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import { exigirCondonacionPermitida, anteriorConSaldoCondonado } from './condonacion.js';
import {
  conceptoDelDescuento,
  datosDeDescuento,
  descuentoBloqueado,
  esEmbargo,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';

/** Lo que editar necesita además de lo común: la política de separación de funciones, por si la edición condona. */
export interface DependenciasDeEdicionDeDescuentos extends DependenciasDeDescuentos {
  politicas: PoliticasDeAnticipos;
}

/** Lo ya cobrado: lo descontado en planillas aprobadas más los abonos menos los reintegros vigentes (centavos). */
const cobradoDe = (descuento: DescuentoDto): number =>
  aCentavos(descuento.descontado ?? '0') +
  aCentavos(descuento.abonado ?? '0') -
  aCentavos(descuento.reintegrado ?? '0');

type Datos = {
  descuentoId: string;
  solicitud: SolicitudDeDescuento;
  vista: VistaDeDescuentos;
  motivo?: string | null | undefined;
};

export class EditarDescuento {
  constructor(private readonly dependencias: DependenciasDeEdicionDeDescuentos) {}

  /**
   * Corrige lo escrito de un descuento vigente que ninguna planilla aprobada aplicó. La persona y la clase no cambian:
   * se anula y se crea otro. Queda en la auditoría como estaba. En un anticipo o una deuda con el patrono, bajar el monto
   * total es condonar la diferencia (§31.5 2): pide `planilla.anticipos.condonar`, el motivo y la separación de funciones,
   * y la entrada `corregir` lleva `saldoCondonadoCentavos`. Quitar el monto total no se permite.
   * @throws MontosSinPermiso, EmbargosSinPermiso, DescuentoConAplicaciones, DescuentoInvalido, MontoTotalNoSeQuita,
   *   CondonarSinPermiso, QuienRegistroOPagoNoCondona, DescuentoNoVigente, RecursoNoEncontrado,
   *   ConceptoNoSirveParaElDescuento o DescuentoSinAutorizacion.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<DescuentoDto & { advertencias: AvisoDePago[] }> {
    const { descuentoId, solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    const { unidadDeTrabajo, descuentos, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await descuentoBloqueado(descuentos, descuentoId);
      await this.exigirEditable(descuento, solicitud);
      const antes = await consultas.obtener(descuentoId);
      const condonado = descuento.corregir(
        datosDeDescuento(solicitud, await conceptoDelDescuento(consultas, solicitud)),
        cobradoDe(antes),
      );
      const advertencias = await this.revisarCondonacion(operador, { ...datos, antes, condonado });
      await descuentos.guardar(descuento);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: descuentoId,
        accion: 'corregir',
        anterior: anteriorConSaldoCondonado(antes, condonado),
        ...(condonado > 0 ? { motivo: motivoValido(datos.motivo ?? '') ?? '' } : {}),
      });
      return { ...proyectarDescuento(await consultas.obtener(descuentoId), vista), advertencias };
    });
  }

  /** Bajar el monto total condona la diferencia: motivo obligatorio y los controles de condonar. */
  private async revisarCondonacion(
    operador: Operador,
    datos: Datos & { antes: DescuentoDto; condonado: number },
  ): Promise<AvisoDePago[]> {
    if (datos.condonado === 0) return [];
    if (motivoValido(datos.motivo ?? '') === null) {
      throw new DescuentoInvalido('Bajar el monto total es condonar: escriba el motivo (de 10 a 300 caracteres).');
    }
    const { politicas } = this.dependencias;
    return exigirCondonacionPermitida({
      descuento: datos.antes,
      vista: datos.vista,
      usuarioId: operador.usuarioId,
      separacion: () => politicas.separacionDeFunciones(operador),
      condonadoCentavos: datos.condonado,
    });
  }

  /** La persona y la clase no cambian, ninguna planilla aprobada lo aplicó y el beneficiario existe. */
  private async exigirEditable(descuento: DescuentoProgramado, solicitud: SolicitudDeDescuento): Promise<void> {
    const { consultas } = this.dependencias;
    const { id, trabajadorId, clase } = descuento.instantanea();
    if (trabajadorId !== solicitud.trabajadorId || clase !== solicitud.clase) {
      throw new DescuentoInvalido('No se cambia la persona ni la clase: anule el descuento y cree otro.');
    }
    if (await consultas.tieneAplicaciones(id.valor)) throw new DescuentoConAplicaciones();
    if (solicitud.beneficiarioTerceroId && !(await consultas.terceroExiste(solicitud.beneficiarioTerceroId))) {
      throw new RecursoNoEncontrado('El beneficiario');
    }
  }
}
