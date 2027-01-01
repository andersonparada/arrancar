import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DocumentoDeVentaParaDestino,
  FacturaAnteriorDeLaNotaDeVenta,
} from '../../../core/contratos/libro-de-ventas.contratos.js';
import { admitirDocumento, type AdmisionDeDocumento } from '../../dominio/admision-de-documentos.js';
import {
  alertaDeNotaConCarteraApagada,
  AVISO_DE_FACTURA_ANTERIOR_NO_CARGADA,
  avisoDeLimite,
} from '../../dominio/avisos.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import { FacturaDeLaNotaNoRecibida, NotaDeOtroCliente, SoloQuetzalesPorAhora } from '../../dominio/errores.js';
import { proponerVencimiento } from '../../dominio/vencimiento.js';
import type { AplicadorDeAbonoRecibido } from '../apoyo/aplicaciones/aplicar-abono-recibido.js';
import type { CargosPorTrasladar, TrasladoDeLaDeuda } from '../apoyo/documentos/traslado-de-la-deuda.js';
import type { CondicionesDeClientes } from '../puertos/puertos-de-condiciones.js';
import type {
  DatosDelLibro,
  FuncionesDeLaCartera,
  PlazoPorOmision,
  RepositorioDeDocumentos,
  SaldosDeClientes,
} from '../puertos/puertos-de-documentos.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
  libro: DatosDelLibro;
  funciones: FuncionesDeLaCartera;
  condiciones: CondicionesDeClientes;
  saldos: SaldosDeClientes;
  plazo: PlazoPorOmision;
  aplicador: AplicadorDeAbonoRecibido;
  traslado: TrasladoDeLaDeuda;
}

/** La factura que corrige la nota, ya traducida a esta cartera. */
interface FacturaDeLaNota {
  /** El id de aquí de la factura (del libro o saldo inicial); `null` si no hay. */
  id: string | null;
  /** La nota cita una factura del sistema anterior que no está cargada como saldo inicial. */
  anteriorNoCargada: boolean;
}

/** Lo que responde la orden: los avisos que Libro de ventas suma a los suyos. */
export interface ResultadoDeRecibir {
  avisos: string[];
}

/**
 * Atiende la orden `cuentas-por-cobrar.recibir_documento` dentro de la transacción de Libro de ventas: si algo falla no
 * se registra nada. Es idempotente por `documentoId`. Guarda el cargo con su vencimiento (la emisión más los días de
 * crédito del cliente en esta empresa, o los meses por omisión; contado vence el mismo día) o el abono sin vencimiento.
 * Con la cartera apagada solo acepta una nota sobre una factura que ya estaba aquí (§24.8-A). El límite de crédito
 * excedido es un aviso: el documento ya existe en la SAT. Un abono con su cargo en la cartera se aplica solo hasta lo que falta cobrar (`AplicarAbonoRecibido`). No audita
 * (es un alta) ni marca el documento como procesado (eso lo hace la aplicación del abono).
 */
export class RecibirDocumento extends CasoDeUsoConFuncion<DocumentoDeVentaParaDestino, ResultadoDeRecibir> {
  readonly requisito = segunLaOperacion(
    'Libro de ventas siempre registra lo que ya ocurrió en la SAT (§24.8-A): ningún interruptor lo impide, pero escribe en la cartera y toma el candado compartido',
  );

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws SoloQuetzalesPorAhora si el documento no es en quetzales.
   * @throws CarteraApagada si la cartera está apagada y el documento no es una nota sobre una factura de aquí.
   * @throws NotaDeOtroCliente si la nota corrige una factura de otro cliente.
   * @throws FacturaDeLaNotaNoRecibida si la factura del libro que cita la nota no está aquí (con la cartera encendida).
   * @throws CargosNoTrasladables, TrasladoQueNoCuadra, RegularizacionConCastigo si regulariza comprobantes de control.
   */
  protected async correr(operador: Operador, documento: DocumentoDeVentaParaDestino): Promise<ResultadoDeRecibir> {
    const { documentos } = this.dependencias;
    if (await documentos.buscarPorDocumentoDeLibro(documento.documentoId, false)) return { avisos: [] };
    if (documento.moneda !== 'GTQ') throw new SoloQuetzalesPorAhora();
    const factura = await this.facturaDeLaNota(documento);
    const admision = await this.admitir(documento, factura);
    if (documento.documentoAfectadoId !== null && !documento.facturaAnterior && factura.id === null) {
      throw new FacturaDeLaNotaNoRecibida();
    }
    const traslado = await this.dependencias.traslado.preparar(documento);
    const guardado = await this.guardar(operador, documento, { factura, traslado });
    if (traslado) await this.dependencias.traslado.trasladar(traslado, guardado);
    const avisosDeAplicar = await this.dependencias.aplicador.ejecutar(operador, guardado);
    return { avisos: [...(await this.avisosDe({ guardado, factura, admision })), ...avisosDeAplicar] };
  }

  private async admitir(
    documento: DocumentoDeVentaParaDestino,
    factura: FacturaDeLaNota,
  ): Promise<AdmisionDeDocumento> {
    return admitirDocumento({
      carteraEncendida: await this.dependencias.funciones.carteraEncendida(),
      tipo: documento.tipo,
      clase: documento.clase,
      facturaEnCartera: factura.id !== null,
    });
  }

  /** A qué factura de aquí apunta la nota: la del libro, el saldo inicial que cita o ninguna. */
  private async facturaDeLaNota(documento: DocumentoDeVentaParaDestino): Promise<FacturaDeLaNota> {
    const { facturaAnterior, documentoAfectadoId, clienteId } = documento;
    if (facturaAnterior) return this.facturaDelSistemaAnterior(clienteId, facturaAnterior);
    if (documentoAfectadoId === null) return { id: null, anteriorNoCargada: false };
    const factura = await this.dependencias.documentos.buscarPorDocumentoDeLibro(documentoAfectadoId, false);
    if (factura && factura.clienteId !== clienteId) throw new NotaDeOtroCliente();
    return { id: factura?.id ?? null, anteriorNoCargada: false };
  }

  private async facturaDelSistemaAnterior(
    clienteId: string,
    anterior: FacturaAnteriorDeLaNotaDeVenta,
  ): Promise<FacturaDeLaNota> {
    const inicial = await this.dependencias.documentos.buscarSaldoInicialDeLaFactura({ clienteId, ...anterior });
    return { id: inicial?.id ?? null, anteriorNoCargada: inicial === null };
  }

  private async guardar(
    operador: Operador,
    documento: DocumentoDeVentaParaDestino,
    { factura, traslado }: { factura: FacturaDeLaNota; traslado: CargosPorTrasladar | null },
  ): Promise<DocumentoPorCobrar> {
    const { documentos, libro } = this.dependencias;
    const { serie, numero } = await libro.serieYNumero(documento.documentoId);
    const propio = documento.clase === 'cargo' && !traslado;
    const vencimiento = traslado?.vencimiento ?? (propio ? await this.vencimientoPara(operador, documento) : null);
    return documentos.agregar({
      heredaVencimiento: traslado !== null,
      documentoId: documento.documentoId,
      tipo: documento.tipo,
      clase: documento.clase,
      clienteId: documento.clienteId,
      serie,
      numero,
      documentoAfectadoId: factura.id,
      fechaEmision: documento.fechaEmision,
      ...(traslado && traslado.entrada > documento.fechaEmision ? { ingresadoEl: traslado.entrada } : {}),
      vencimiento,
      totalCentavos: documento.totalCentavos,
    });
  }

  private async vencimientoPara(operador: Operador, documento: DocumentoDeVentaParaDestino): Promise<string> {
    const { condiciones, plazo } = this.dependencias;
    const { diasDeCredito } = await condiciones.de(documento.clienteId);
    return proponerVencimiento({
      fechaEmision: documento.fechaEmision,
      diasDeCredito,
      mesesPorOmision: await plazo.meses(operador),
    });
  }

  private async avisosDe(datos: {
    guardado: DocumentoPorCobrar;
    factura: FacturaDeLaNota;
    admision: AdmisionDeDocumento;
  }): Promise<string[]> {
    const { guardado, factura, admision } = datos;
    const avisos: string[] = [];
    if (factura.anteriorNoCargada) avisos.push(AVISO_DE_FACTURA_ANTERIOR_NO_CARGADA);
    if (admision === 'excepcion') avisos.push(alertaDeNotaConCarteraApagada(guardado.clase));
    if (guardado.clase === 'cargo') avisos.push(...(await this.avisosDeLimite(guardado)));
    return avisos;
  }

  private async avisosDeLimite({ clienteId }: DocumentoPorCobrar): Promise<string[]> {
    const { condiciones, saldos } = this.dependencias;
    const { limiteCentavos } = await condiciones.de(clienteId);
    return avisoDeLimite(await saldos.saldoCentavos(clienteId), limiteCentavos);
  }
}
