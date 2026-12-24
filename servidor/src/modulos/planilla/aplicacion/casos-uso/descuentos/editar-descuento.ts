import { avisoDeDocumentoRepetido } from './avisos-de-documento.js';
import type { RepositorioDeEntregas } from '../../puertos/puertos-de-entregas.js';
import { exigirSinAsignar } from './errores-de-anticipos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { DescuentoProgramado, UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import { DescuentoConAplicaciones, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import {
  aumentoDeLaDeuda,
  avisoDeInicioLejano,
  exigirValesActivados,
  revisarAumentoDeDeuda,
} from './avisos-de-descuento.js';
import type { SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';
import { guardarCorreccion } from './guardar-correccion.js';
import { quedoTodoPorAutorizar } from './sin-escribir.js';
import type { RepositorioDeOrdenesDeEmbargo } from '../../puertos/puertos-de-ordenes.js';
import { exigirCambioDeSubtipo } from './cambio-de-subtipo.js';
import { informarDeudaPorDanos, type DependenciasDeDeudaPorDanos } from './deuda-por-danos.js';
import { registrarCondonacion, type DependenciasDeCondonacion } from './registrar-condonacion.js';
import { exigirCondonacionPermitida, anteriorConSaldoCondonado } from './condonacion.js';
import {
  conceptoDelDescuento,
  datosDeDescuento,
  descuentoBloqueado,
  esEmbargo,
  exigirBeneficiario,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';
import { ubicacionDelDescuento, ubicacionDeLaFicha } from './ubicacion-del-descuento.js';
import { avisosDelEmbargo, cambiaLaRetencion, type AvisosDelEmbargo } from './avisos-del-embargo.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';

/** Lo que editar necesita además de lo común: la separación de funciones y el registro de la condonación, por si condona. */
export type DependenciasDeEdicionDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeCondonacion &
  DependenciasDeDeudaPorDanos & {
    solicitudes: SolicitudesDeEmbargo;
    ordenes: RepositorioDeOrdenesDeEmbargo;
    politicas: PoliticasDeAnticipos;
    entregas: RepositorioDeEntregas;
  };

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

const motivoDe = ({ motivo }: Datos): string => motivoValido(motivo ?? '') ?? '';

export class EditarDescuento {
  constructor(private readonly dependencias: DependenciasDeEdicionDeDescuentos) {}

  /**
   * Corrige lo escrito de un descuento vigente que ninguna planilla aprobada aplicó. La persona y la clase no cambian:
   * se anula y se crea otro. Queda en la auditoría como estaba. En un anticipo o una deuda con el patrono, bajar el monto
   * total es condonar la diferencia (§31.5 2): pide `planilla.anticipos.condonar`, el motivo y la separación de funciones,
   * la entrada `corregir` lleva `saldoCondonadoCentavos` y queda registrada la condonación de la diferencia (§37.15). Quitar el monto total no se
   * permite y subir el monto de un anticipo, tampoco: el dinero nuevo es otro anticipo (`anticipo_informado_no_sube`).
   * @throws MontosSinPermiso, EmbargosSinPermiso, EmbargoSinBeneficiario, DescuentoConAplicaciones, DescuentoInvalido, MontoTotalNoSeQuita,
   *   AnticipoInformadoNoSube,
   *   CondonarSinPermiso, QuienRegistroOPagoNoCondona, DescuentoNoVigente, RecursoNoEncontrado,
   *   ConceptoNoSirveParaElDescuento o DescuentoSinAutorizacion.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<DescuentoDto & { advertencias: AvisoDePago[] }> {
    const { solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    exigirBeneficiario(solicitud);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.corregir(operador, datos));
  }

  private async corregir(operador: Operador, datos: Datos): Promise<DescuentoDto & { advertencias: AvisoDePago[] }> {
    const { descuentoId, solicitud, vista } = datos;
    const { consultas } = this.dependencias;
    const { descuento, escrito, antes } = await this.leerEditable(operador, datos);
    const deSubtipo = exigirCambioDeSubtipo(antes, solicitud, datos.motivo);
    const condonado = descuento.corregir(
      datosDeDescuento(solicitud, await conceptoDelDescuento(consultas, solicitud)),
      cobradoDe(antes),
    );
    const advertencias = [...deSubtipo, ...(await this.revisar(operador, { ...datos, antes, condonado }))];
    descuento.ubicar(await this.ubicacion(solicitud, antes));
    advertencias.push(...(await guardarCorreccion(this.dependencias, { ...datos, descuento, escrito, antes })));
    const embargo = await this.avisosDeLaCorreccion(operador, antes);
    const sinEscribir = await quedoTodoPorAutorizar(consultas, antes, advertencias);
    await this.informarElAumento(operador, { antes, solicitud });
    if (condonado > 0) await this.condonarLaDiferencia(operador, { antes, condonado, motivo: datos.motivo });
    const conMotivo = condonado > 0 || deSubtipo.length > 0;
    const motivo = conMotivo ? motivoDe(datos) : embargo.motivo;
    if (!sinEscribir) await this.dejarRastro({ antes, condonado, motivo });
    return this.ficha({ descuentoId, vista, advertencias: [...advertencias, ...embargo.avisos] });
  }

  /** El descuento con su candado, lo que tenía escrito y su ficha, si todavía se puede corregir. */
  private async leerEditable(operador: Operador, { descuentoId, solicitud }: Datos) {
    const { descuentos, consultas, solicitudes } = this.dependencias;
    await solicitudes.reglas.bloquear(descuentoId);
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const escrito = descuento.instantanea();
    await this.exigirEditable(operador, { descuento, solicitud });
    return { descuento, escrito, antes: await consultas.obtener(descuentoId) };
  }

  /** La respuesta de la corrección, con el aviso de documento repetido. */
  private async ficha(datos: Pick<Datos, 'descuentoId' | 'vista'> & { advertencias: AvisoDePago[] }) {
    const { consultas } = this.dependencias;
    const descuento = await consultas.obtener(datos.descuentoId);
    const repetido = await avisoDeDocumentoRepetido(consultas, descuento);
    return { ...proyectarDescuento(descuento, datos.vista), advertencias: [...datos.advertencias, ...repetido] };
  }

  /** La ubicación de la ficha; quien cambia la fecha de algo que no es embargo necesita una relación que la cubra. */
  private ubicacion(solicitud: SolicitudDeDescuento, antes: DescuentoDto): Promise<UbicacionDeDescuento> {
    const { consultas } = this.dependencias;
    const { trabajadorId, clase, fechaDeInicio } = solicitud;
    if (esEmbargo(clase) || fechaDeInicio === antes.fechaDeInicio) return ubicacionDeLaFicha(consultas, trabajadorId);
    return ubicacionDelDescuento(consultas, { trabajadorId, fecha: fechaDeInicio });
  }

  /** Los avisos del embargo ya corregido; los de finiquitos, solo si cambió lo que se retiene. */
  private async avisosDeLaCorreccion(operador: Operador, antes: DescuentoDto): Promise<AvisosDelEmbargo> {
    const { consultas, reloj } = this.dependencias;
    const orden = await consultas.obtener(antes.id);
    const revisarFiniquitos = cambiaLaRetencion(antes, orden);
    return avisosDelEmbargo(consultas, { orden, hoy: await reloj.hoy(operador), revisarFiniquitos });
  }

  /** La corrección en la auditoría, con el saldo condonado, el motivo o la marca del embargo frente a un finiquito. */
  private dejarRastro(datos: { antes: DescuentoDto; condonado: number; motivo: string | null }): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: datos.antes.id,
      accion: 'corregir',
      anterior: anteriorConSaldoCondonado(datos.antes, datos.condonado),
      ...(datos.motivo === null ? {} : { motivo: datos.motivo }),
    });
  }

  /** Lo que condona, lo que sube y cuándo empieza a cobrarse: los controles y sus avisos. */
  private async revisar(
    operador: Operador,
    datos: Datos & { antes: DescuentoDto; condonado: number },
  ): Promise<AvisoDePago[]> {
    const { antes, solicitud } = datos;
    return [
      ...(await this.revisarCondonacion(operador, datos)),
      ...(await revisarAumentoDeDeuda(this.dependencias.politicas, { operador, antes, solicitud })),
      ...(await avisoDeInicioLejano(this.dependencias, operador, solicitud.fechaDeInicio)),
    ];
  }

  private informarElAumento(
    operador: Operador,
    datos: { antes: DescuentoDto; solicitud: SolicitudDeDescuento },
  ): Promise<void> {
    const { antes } = datos;
    const montoCentavos = aumentoDeLaDeuda(antes, datos.solicitud);
    const pedido = { operador, descuento: antes, montoCentavos };
    return informarDeudaPorDanos(this.dependencias, pedido);
  }

  private condonarLaDiferencia(
    operador: Operador,
    datos: { antes: DescuentoDto; condonado: number; motivo?: string | null | undefined },
  ): Promise<void> {
    const motivo = motivoValido(datos.motivo ?? '') ?? '';
    const { antes, condonado: montoCentavos } = datos;
    return registrarCondonacion(this.dependencias, { operador, antes, motivo, montoCentavos, origen: 'corregir' });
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
      tratamiento: (porDanos) => politicas.tratamientoDeCondonacion(operador, porDanos),
      condonadoCentavos: datos.condonado,
    });
  }

  /** La persona y la clase no cambian, ninguna planilla aprobada lo aplicó y el beneficiario existe. */
  private async exigirEditable(
    operador: Operador,
    { descuento, solicitud }: { descuento: DescuentoProgramado; solicitud: SolicitudDeDescuento },
  ): Promise<void> {
    const { consultas, politicas } = this.dependencias;
    await exigirValesActivados(politicas, operador, solicitud.forma === 'vale_del_periodo');
    const { id, trabajadorId, clase } = descuento.instantanea();
    if (trabajadorId !== solicitud.trabajadorId || clase !== solicitud.clase) {
      throw new DescuentoInvalido('No se cambia la persona ni la clase: anule el descuento y cree otro.');
    }
    if (await consultas.tieneAplicaciones(id.valor))
      throw new DescuentoConAplicaciones((await consultas.obtener(id.valor)).clase);
    await exigirSinAsignar(this.dependencias.entregas, id.valor);
    if (solicitud.beneficiarioTerceroId && !(await consultas.terceroExiste(solicitud.beneficiarioTerceroId))) {
      throw new RecursoNoEncontrado('El beneficiario');
    }
  }
}
