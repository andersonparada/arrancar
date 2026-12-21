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
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { publicarAnticipoAnulado, type DependenciasDeEventosDeAnticipos } from './eventos-de-anticipos.js';
import { exigirCondonacionPermitida, anteriorConSaldoCondonado } from './condonacion.js';
import {
  conceptoDelDescuento,
  datosDeDescuento,
  descuentoBloqueado,
  esEmbargo,
  exigirBeneficiarioDelEmbargo,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';

/** Lo que editar necesita además de lo común: la separación de funciones, por si la edición condona, y los eventos de la condonación. */
export type DependenciasDeEdicionDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeEventosDeAnticipos & { politicas: PoliticasDeAnticipos; reloj: Reloj };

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
   * la entrada `corregir` lleva `saldoCondonadoCentavos` y, en un anticipo, se publica `planilla.anticipo_anulado` (tipo
   * `condonacion`, por la diferencia), que Contabilidad deja como hecho pendiente (§34). Quitar el monto total no se
   * permite y subir el monto de un anticipo, tampoco: el dinero nuevo es otro anticipo (`anticipo_informado_no_sube`).
   * @throws MontosSinPermiso, EmbargosSinPermiso, EmbargoSinBeneficiario, DescuentoConAplicaciones, DescuentoInvalido, MontoTotalNoSeQuita,
   *   AnticipoInformadoNoSube,
   *   CondonarSinPermiso, QuienRegistroOPagoNoCondona, DescuentoNoVigente, RecursoNoEncontrado,
   *   ConceptoNoSirveParaElDescuento o DescuentoSinAutorizacion.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<DescuentoDto & { advertencias: AvisoDePago[] }> {
    const { solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    exigirBeneficiarioDelEmbargo(solicitud);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.corregir(operador, datos));
  }

  private async corregir(operador: Operador, datos: Datos): Promise<DescuentoDto & { advertencias: AvisoDePago[] }> {
    const { descuentoId, solicitud, vista } = datos;
    const { descuentos, consultas, auditoria } = this.dependencias;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    await this.exigirEditable(descuento, solicitud);
    const antes = await consultas.obtener(descuentoId);
    const condonado = descuento.corregir(
      datosDeDescuento(solicitud, await conceptoDelDescuento(consultas, solicitud)),
      cobradoDe(antes),
    );
    const advertencias = await this.revisarCondonacion(operador, { ...datos, antes, condonado });
    await descuentos.guardar(descuento);
    if (condonado > 0 && antes.clase === 'anticipo') await this.informarLaCondonacion(operador, { antes, condonado });
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: descuentoId,
      accion: 'corregir',
      anterior: anteriorConSaldoCondonado(antes, condonado),
      ...(condonado > 0 ? { motivo: motivoValido(datos.motivo ?? '') ?? '' } : {}),
    });
    return { ...proyectarDescuento(await consultas.obtener(descuentoId), vista), advertencias };
  }

  /** Bajar el monto de un anticipo ya informado condona la diferencia: Contabilidad la recibe como hecho pendiente (§34). */
  private async informarLaCondonacion(
    operador: Operador,
    datos: { antes: DescuentoDto; condonado: number },
  ): Promise<void> {
    const fechaDeAnulacion = await this.dependencias.reloj.hoy(operador);
    const anulacion = { fechaDeAnulacion, tipo: 'condonacion' as const, saldoCondonadoCentavos: datos.condonado };
    await publicarAnticipoAnulado(this.dependencias, { operador, antes: datos.antes, anulacion });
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
