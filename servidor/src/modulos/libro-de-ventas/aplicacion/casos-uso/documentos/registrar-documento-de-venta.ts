import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { armarDocumentoDeVenta } from '../../../dominio/armado-del-documento.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import { confirmacionDeFespDePersonaJuridica } from '../../../dominio/fesp-a-persona-juridica.js';
import { DocumentoDeVentaRegistrado } from '../../../dominio/eventos.js';
import { periodoDelImpuesto } from '../../../dominio/fechas-del-libro.js';
import { resolverTipoDeDocumento } from '../../../dominio/resolver-tipo.js';
import { exigirTipoDelRegimen } from '../../../dominio/tipos-de-factura-del-regimen.js';
import type { RegistroDeDocumentoDeVentaDto } from '../../dto/documento-de-venta.dto.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';
import { DocumentoRepetido } from '../../errores.js';
import type {
  CatalogosParaDocumentos,
  ClaveDeDocumentoDeVenta,
  ControlDePeriodosParaVentas,
  DestinosDeVenta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import { motivoDeLaNotaDeCredito } from '../../../dominio/retenciones/ajuste-por-nota-de-credito.js';
import type { RetencionesAlRegistrar, RetencionesPreparadas } from '../retenciones/retenciones-al-registrar.js';
import type { RetencionesDeLasBajas } from '../retenciones/retenciones-de-las-bajas.js';
import { CargadorDeContexto, type DependenciasDelCargador } from './cargador-de-contexto.js';
import type { LiquidacionDeDocumento } from '../../../dominio/liquidacion/liquidacion-de-documento.js';
import { enviarAlDestino } from './enviar-al-destino.js';
import { paraElEvento } from './documento-para-otros-modulos.js';
import { claveDe, claveDeLaSolicitud, solicitudArmada } from './solicitud-armada.js';
import { LiquidacionesDelDocumento, type DependenciasDeLiquidaciones } from './liquidaciones-del-documento.js';
import { revisarElPeriodo } from './guardia-del-periodo.js';
import { LigaDelDocumento, type DependenciasDeLaLiga, type LigaDeUnRegistro } from '../ligas/liga-del-documento.js';
import { GuardadoDelDocumento } from './guardado-del-documento.js';
import type { OpcionesDeRegistro } from './opciones-de-registro.js';

export type { OpcionesDeRegistro };
import { resolverLineas } from './resolutor-de-lineas.js';

import type { DependenciasDelMesCerrado } from './mes-cerrado-en-contabilidad.js';

interface Dependencias
  extends
    DependenciasDelCargador,
    DependenciasDeLiquidaciones,
    DependenciasDelMesCerrado,
    Omit<DependenciasDeLaLiga, 'historial' | 'repositorio'> {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosDeVenta;
  catalogos: CatalogosParaDocumentos;
  control: ControlDePeriodosParaVentas;
  destinos: DestinosDeVenta;
  bandeja: EnlaceConLaBandeja;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  retencionesAlRegistrar: RetencionesAlRegistrar;
  retencionesDeLasBajas: RetencionesDeLasBajas;
}

/**
 * Registra un documento de venta (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §7.1): toma el régimen de la
 * empresa **del mes del documento**, valida las reglas fiscales del dominio (derogación, fecha de inicio, notas,
 * receptor, destino), calcula líneas y totales, rechaza el repetido, lo guarda con sus líneas y, si va a la cartera, le
 * manda `cuentas-por-cobrar.recibir_documento` en la misma transacción (si responde con error, no se registra nada).
 * Si tiene FEL, deja registrada la fila de la bandeja de la SAT con esa autorización. Tras confirmar publica
 * `documento_registrado`. Un documento no se edita: se anula o se elimina.
 */
interface LoQueFaltaTrasGuardar {
  documento: DocumentoDeVenta;
  liquidaciones: readonly LiquidacionDeDocumento[];
  contexto: { tieneVentaDeActivo: boolean; destinosActivos: readonly string[] };
  opciones: OpcionesDeRegistro;
  liga: LigaDeUnRegistro;
}

const ligadaDe = ({ preparada }: LigaDeUnRegistro) => ({ ligada: preparada !== null });

export class RegistrarDocumentoDeVenta {
  private readonly cargador: CargadorDeContexto;
  private readonly liquidaciones: LiquidacionesDelDocumento;
  private readonly liga: LigaDelDocumento;
  private readonly guardado: GuardadoDelDocumento;

  constructor(private readonly dependencias: Dependencias) {
    this.liga = new LigaDelDocumento(dependencias);
    this.cargador = new CargadorDeContexto(dependencias);
    this.liquidaciones = new LiquidacionesDelDocumento(dependencias);
    this.guardado = new GuardadoDelDocumento(dependencias, this.liquidaciones);
  }

  /**
   * @throws las reglas del dominio y de `CargadorDeContexto`; PeriodoDeclarado, DocumentoRepetido, y el error de la
   *   cartera si rechaza el documento.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeDocumentoDeVenta,
    opciones: OpcionesDeRegistro = {},
  ): Promise<RegistroDeDocumentoDeVentaDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { evento, salida } = await this.registrar(operador, solicitud, opciones);
      await publicadorEventos.publicar([new DocumentoDeVentaRegistrado(evento)]);
      return salida;
    });
  }

  private async registrar(operador: Operador, pedida: SolicitudDeDocumentoDeVenta, opciones: OpcionesDeRegistro) {
    // Un «sí» que ya se guardó y se reenvía es un documento repetido, no una venta ligada a otra factura (VCJ-9).
    if (pedida.ventasAnotadas?.length) await this.exigirQueNoEsteRepetido(claveDeLaSolicitud(pedida));
    const liga = await this.liga.preparar(operador, pedida);
    const { solicitud } = liga,
      avisosDelPeriodo = await this.revisarElMes(liga.solicitud, opciones);
    const contexto = await this.armar(operador, solicitud, opciones.deLaSat ?? false);
    const { armado, regimen } = contexto,
      { documento } = armado;
    // Antes de preguntar por ventas: un número repetido nunca sirve para tantear totales (VCJ-9).
    const claveRepetida = claveDe(documento);
    await this.exigirQueNoEsteRepetido(claveRepetida);
    const avisosDeLaLiga = await this.liga.revisar(operador, documento, { ...liga, ...contexto });
    const retenciones = await this.dependencias.retencionesAlRegistrar.preparar(operador, documento, regimen);
    const liquidaciones = await this.armarLiquidaciones(operador, { documento, solicitud, retenciones, opciones });
    const avisoDeReregistro = await this.avisoDeNuevoRegistro(claveRepetida);
    await this.guardado.guardar(documento, { ...contexto, ...opciones, retenciones, liquidaciones, ...ligadaDe(liga) });
    const despues = await this.llevarASusDestinos(operador, { documento, liquidaciones, contexto, opciones, liga });
    const guardado = await this.dependencias.repositorio.buscar(documento.id, false);
    const avisos = [
      ...[...avisosDelPeriodo, ...armado.avisos, ...avisosDeLaLiga, ...retenciones.avisos],
      ...[...avisoDeReregistro, ...despues],
    ];
    const datosDelEvento = { ...contexto, ...retenciones, liquidaciones, opciones, preparada: liga.preparada };
    return { evento: paraElEvento(documento, datosDelEvento), salida: { documento: guardado!.ficha, avisos } };
  }

  /** La factura de la nota, el destino y las ventas ligadas, con el documento ya guardado. Devuelve los avisos. */
  private async llevarASusDestinos(operador: Operador, datos: LoQueFaltaTrasGuardar): Promise<string[]> {
    const { documento, liquidaciones, contexto, opciones, liga } = datos;
    await this.guardado.anotarElMesCerrado(documento, operador);
    const avisosDeLasNotas = await this.ajustarLaFacturaDeLaNota(documento, liquidaciones);
    const destino = { documento, ...contexto, ...opciones, sustituyeCargos: liga.preparada?.cargoIds };
    const delDestino = await enviarAlDestino(this.dependencias, operador, destino);
    await this.liga.cerrar(operador, documento, liga);
    return [...avisosDeLasNotas, ...delDestino];
  }

  private revisarElMes({ fechaEmision, fechaDelImpuesto }: SolicitudDeDocumentoDeVenta, opciones: OpcionesDeRegistro) {
    const { control } = this.dependencias;
    const periodo = periodoDelImpuesto(fechaEmision, fechaDelImpuesto);
    return revisarElPeriodo(control, periodo, opciones.motivoDelMesDeclarado);
  }

  /** Cómo se liquida el documento sin destino: la clase, el reparto y lo que suman las retenciones de esta transacción. */
  private armarLiquidaciones(
    operador: Operador,
    datos: {
      documento: DocumentoDeVenta;
      solicitud: SolicitudDeDocumentoDeVenta;
      retenciones: RetencionesPreparadas;
      opciones: OpcionesDeRegistro;
    },
  ): Promise<LiquidacionDeDocumento[]> {
    const { documento, solicitud, retenciones, opciones } = datos;
    return this.liquidaciones.armar(operador, documento, {
      pedidas: solicitud.liquidacion,
      retencionesCentavos: retenciones.retenciones.reduce((suma, retencion) => suma + retencion.monto, 0),
      puedeLiquidarSinDinero: opciones.puedeLiquidarSinDinero ?? false,
      conTurno: opciones.conTurno ?? false,
    });
  }

  /**
   * Lo que una nota, ya guardada, cambia en su factura: la de crédito rebaja en proporción las retenciones que aún no
   * tienen constancia ni descuento; y toda rebaja de «Clientes sin auxiliar» (de crédito o de abono) debe caber en lo
   * que la factura debe después de ese ajuste.
   */
  private async ajustarLaFacturaDeLaNota(
    documento: DocumentoDeVenta,
    liquidaciones: readonly LiquidacionDeDocumento[],
  ): Promise<string[]> {
    const avisos = await this.reajustarLasRetencionesDeLaFactura(documento);
    await this.liquidaciones.exigirQueLaRebajaAlcance(documento, liquidaciones);
    return avisos;
  }

  private async reajustarLasRetencionesDeLaFactura(documento: DocumentoDeVenta): Promise<string[]> {
    if (documento.tipo !== 'nota_de_credito' || !documento.documentoAfectadoId) return [];
    return this.dependencias.retencionesDeLasBajas.reajustarPorNotas(
      documento.documentoAfectadoId,
      motivoDeLaNotaDeCredito(documento),
    );
  }

  /** El contexto, las líneas y el documento armado con todas las reglas fiscales. */
  private async armar(operador: Operador, solicitud: SolicitudDeDocumentoDeVenta, deLaSat: boolean) {
    const { tipo, tipoDte } = resolverTipoDeDocumento(solicitud);
    const contexto = await this.cargador.cargar(operador, solicitud);
    const { lineas, tieneVentaDeActivo } = await resolverLineas(this.dependencias.catalogos, solicitud.lineas);
    const armado = armarDocumentoDeVenta(solicitudArmada(solicitud, { tipo, tipoDte, lineas }), contexto);
    const { regimen, destinosActivos } = contexto;
    const confirmacion = confirmacionDeFespDePersonaJuridica(armado.documento.tipo, regimen, solicitud.confirmar);
    const tipoFueraDelRegimen = exigirTipoDelRegimen(armado.documento, {
      ...{ regimen: regimen.regimenIva, confirmado: solicitud.tipoConfirmado ?? false, deLaSat },
    });
    const { fechaDeInicio } = contexto;
    return { armado, tieneVentaDeActivo, regimen, destinosActivos, confirmacion, tipoFueraDelRegimen, fechaDeInicio };
  }

  private async exigirQueNoEsteRepetido(clave: ClaveDeDocumentoDeVenta): Promise<void> {
    const repetido = await this.dependencias.repositorio.buscarRepetido(clave);
    if (repetido) throw new DocumentoRepetido(repetido.id);
  }

  /** Un DTE con un registro anulado por error interno se vuelve a registrar, pero se pide confirmar que sigue vigente. */
  private async avisoDeNuevoRegistro(clave: ClaveDeDocumentoDeVenta): Promise<string[]> {
    const fecha = await this.dependencias.repositorio.fechaDeUnRegistroAnuladoPorError(clave);
    if (!fecha) return [];
    const [anio, mes, dia] = fecha.split('-');
    return [
      `Este DTE ya tuvo un registro anulado por error interno el ${dia}/${mes}/${anio}. Confirme en la Agencia Virtual que sigue vigente.`,
    ];
  }
}
