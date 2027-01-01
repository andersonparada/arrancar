import type { DocumentoGuardadoDeVenta } from '../../puertos/puertos-de-documentos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { anioDe } from '../../../../core/calendario/dominio/fecha-iso.js';
import {
  causaDeAnulacionValida,
  exigirAnulable,
  fechaDeAnulacionValida,
  motivoDeAnulacionValido,
  type CausaDeAnulacion,
} from '../../../dominio/baja-de-documento.js';
import { exigirBajaDesdeSuOrigen } from '../../../dominio/factura-de-una-venta.js';
import type { FuenteDeCalendario } from '../../../dominio/calendario-laboral.js';
import { avisosDelPlazoDeAnulacion } from '../../../dominio/plazo-de-anulacion-en-la-sat.js';
import type { AnulacionDeDocumentoDeVentaDto, DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import type { PeticionDeAnulacionDeVenta } from '../../dto/solicitud-de-documento.js';
import type {
  ControlDePeriodosParaVentas,
  DestinosDeVenta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import { avisarAnulacion, exigirQueLasNotasSigaCabiendo } from './bajas-con-el-destino.js';
import { eventoDeAnulacion } from './documento-para-otros-modulos.js';
import {
  LiquidacionesDelDocumento,
  type ContrapartidaDeAnulacion,
  type DependenciasDeLiquidaciones,
} from './liquidaciones-del-documento.js';
import type { RetencionesDeLasBajas } from '../retenciones/retenciones-de-las-bajas.js';
import { revisarElPeriodo } from './guardia-del-periodo.js';
import type { VentasAnotadas } from '../../puertos/puertos-de-ligas.js';
import { LigaNoValida } from '../../../dominio/liga-con-ventas.js';

/** La anulación pedida, con la causa y el motivo ya validados y la fecha de la SAT si la hay. */
interface BajaPedida {
  documentoId: string;
  causa: CausaDeAnulacion;
  motivo: string;
  fecha: string | null;
  liquidacion: PeticionDeAnulacionDeVenta['liquidacion'];
  desdeLaVenta: boolean;
  motivoDelMesDeclarado: string | null | undefined;
}

interface Dependencias extends DependenciasDeLiquidaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosDeVenta;
  destinos: DestinosDeVenta;
  bandeja: EnlaceConLaBandeja;
  control: ControlDePeriodosParaVentas;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  calendario: FuenteDeCalendario;
  retencionesDeLasBajas: RetencionesDeLasBajas;
  ventasAnotadas: Pick<VentasAnotadas, 'activo'>;
}

/**
 * Anula un documento vigente con su causa y su motivo (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §7.2): avisa
 * a la cartera (`documento_por_anular`) antes de cambiar nada, lo deja `anulado` con su fecha y usuario, lo audita con
 * la ficha anterior y, en la misma transacción, publica `documento_anulado`. Con el control de períodos encendido, un mes declarado
 * no se toca (salvo, con su motivo, la factura que la SAT ya anuló); apagado, avisa que hay que rectificar. Si la causa es un error de captura y ya pasó el plazo de la SAT para
 * anular el DTE, avisa que solo cabe una nota de crédito. El número y la autorización FEL los ocupan lo vigente y lo anulado en la SAT; lo anulado por
 * error de captura o por no ser de la empresa es un registro interno equivocado, no ocupa el número y el DTE correcto se
 * vuelve a registrar, y su fila de la bandeja de la SAT vuelve a `pendiente`; anulado en la SAT, la fila sigue registrada.
 */
export class AnularDocumentoDeVenta {
  private readonly liquidaciones: LiquidacionesDelDocumento;

  constructor(private readonly dependencias: Dependencias) {
    this.liquidaciones = new LiquidacionesDelDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoDeAnulacionInvalido, CausaDeAnulacionInvalida, FechaDeAnulacionRequerida, FechaDeAnulacionInvalida,
   *   DocumentoYaAnulado, DocumentoConNotasVigentes, NotaDeDebitoSostieneNotasDeCredito, PeriodoDeclarado,
   *   DestinoInactivo, FacturaDeUnaVenta (nació de una venta y no la anula ella), o el error de la cartera si rechaza la
   *   anulación (por ejemplo, porque ya tiene cobros).
   */
  async ejecutar(
    operador: Operador,
    peticion: PeticionDeAnulacionDeVenta,
    {
      desdeLaVenta = false,
      motivoDelMesDeclarado,
    }: { desdeLaVenta?: boolean; motivoDelMesDeclarado?: string | null | undefined } = {},
  ): Promise<AnulacionDeDocumentoDeVentaDto> {
    const causa = causaDeAnulacionValida(peticion.causa);
    const motivo = motivoDeAnulacionValido(peticion.motivo);
    const { unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const resultado = await this.anular(operador, {
        documentoId: peticion.documentoId,
        causa,
        motivo,
        fecha: peticion.fechaDeAnulacion ?? null,
        liquidacion: peticion.liquidacion ?? null,
        desdeLaVenta,
        motivoDelMesDeclarado,
      });
      await this.publicar(operador, resultado);
      return resultado.salida;
    });
  }

  /** Dentro de la transacción: el evento lleva la fecha, la contrapartida de la liquidación y lo que resuelve la cartera. */
  private async publicar(
    operador: Operador,
    resultado: { salida: AnulacionDeDocumentoDeVentaDto; contrapartida: ContrapartidaDeAnulacion },
  ): Promise<void> {
    const evento = eventoDeAnulacion(operador, resultado.salida.documento, resultado.contrapartida);
    await this.dependencias.publicadorEventos.publicar([evento]);
  }

  private async bloqueadoYAnulable(
    { documentoId, desdeLaVenta }: BajaPedida,
    operador: Operador,
  ): Promise<DocumentoGuardadoDeVenta> {
    const guardado = await this.dependencias.repositorio.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    exigirBajaDesdeSuOrigen(guardado.hechos, desdeLaVenta);
    exigirAnulable(guardado.hechos);
    await this.exigirQueSePuedaSoltar(operador, guardado);
    return guardado;
  }

  private async anular(operador: Operador, peticion: BajaPedida) {
    const { repositorio, destinos, control, reloj } = this.dependencias;
    const guardado = await this.bloqueadoYAnulable(peticion, operador);
    const { ficha } = guardado;
    const hoy = await reloj.hoy(operador);
    const fecha = fechaDeAnulacionValida(peticion, { emision: ficha.fechaEmision, hoy });
    const avisosDelPeriodo = await revisarElPeriodo(control, ficha.periodo, peticion.motivoDelMesDeclarado);
    await exigirQueLasNotasSigaCabiendo(repositorio, guardado);
    const { causa, motivo } = peticion;
    const delDestino = await avisarAnulacion(destinos, operador, {
      documentoId: ficha.id,
      destino: ficha.destino,
      motivo,
    });
    await repositorio.anular(ficha.id, { anuladoPor: operador.usuarioId, motivo, causa, fecha });
    if (causa !== 'fel_anulada_en_la_sat') await this.dependencias.bandeja.soltar(ficha.id);
    await this.auditar(ficha, peticion);
    const contrapartida = await this.liquidar(operador, ficha, peticion);
    const avisosDeRetenciones = await this.dependencias.retencionesDeLasBajas.alAnular(operador, ficha, motivo);
    const avisosDelPlazo = await this.avisosDelPlazo(ficha, { causa, hoy });
    const anulado = await repositorio.buscar(ficha.id, false);
    const avisos = [...avisosDelPeriodo, ...delDestino.avisos, ...avisosDeRetenciones, ...avisosDelPlazo];
    const { quedoDineroAFavor } = delDestino;
    return { contrapartida, salida: { documento: anulado!.ficha, avisos, quedoDineroAFavor } };
  }

  /** Sin Ventas y cobros las ventas ligadas seguirían con factura. */
  private async exigirQueSePuedaSoltar(operador: Operador, { hechos }: DocumentoGuardadoDeVenta): Promise<void> {
    if (!hechos.ligaVentas || (await this.dependencias.ventasAnotadas.activo(operador))) return;
    throw new LigaNoValida('Active Ventas y cobros para anularla: cubre ventas anotadas allí.');
  }

  /** Escribe la contrapartida de la liquidación del documento (§24.10-L6); sin elección, lo recibido queda «por clasificar». */
  private async liquidar(
    operador: Operador,
    ficha: DocumentoDeVentaFichaDto,
    peticion: BajaPedida,
  ): Promise<ContrapartidaDeAnulacion> {
    const contrapartida = await this.liquidaciones.alAnular(operador, ficha, { pedida: peticion.liquidacion });
    await this.liquidaciones.guardar(contrapartida.filas);
    return contrapartida;
  }

  /** Lo anulado en un mes declarado deja además constancia de por qué, como lo registrado en él. */
  private async auditar(ficha: DocumentoDeVentaFichaDto, baja: BajaPedida): Promise<void> {
    const { causa, motivo, motivoDelMesDeclarado: mes } = baja;
    const rastro = { recurso: 'libro-de-ventas.documentos', registroId: ficha.id, anterior: ficha };
    const { auditoria } = this.dependencias;
    await auditoria.registrar({ ...rastro, accion: 'anular', motivo: `${causa}: ${motivo}` });
    if (mes) await auditoria.registrar({ ...rastro, accion: 'confirmar', motivo: `mes_declarado: ${mes}` });
  }

  /** Solo un DTE con FEL tiene plazo de anulación en la SAT; sin la bandeja aún no se sabe si ya está anulado allá. */
  private async avisosDelPlazo(ficha: DocumentoDeVentaFichaDto, contexto: { causa: CausaDeAnulacion; hoy: string }) {
    if (contexto.causa !== 'error_de_captura' || ficha.autorizacionFel === null) return [];
    const anio = anioDe(ficha.periodo);
    const calendario = await this.dependencias.calendario.paraAnios([anio, anio + 1]);
    const datos = {
      causa: contexto.causa,
      tieneFel: ficha.autorizacionFel !== null,
      anuladoEnLaSat: false,
      hoy: contexto.hoy,
      periodo: ficha.periodo,
    };
    return avisosDelPlazoDeAnulacion(datos, calendario);
  }
}
