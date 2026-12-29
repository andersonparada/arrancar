import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  BancarizacionDeCompensacion,
  PagoDeCompensacion,
  PagoDeCompensacionHecho,
  RenglonPagadoPorCompensacion,
} from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { ProveedorSinNombreDelNit } from '../../../dominio/errores-de-registro-de-pago.js';
import { RetencionPorConfirmarAlPagar } from '../../../dominio/errores-de-compensacion.js';
import { etiquetaDe } from '../../../dominio/documento-por-pagar.js';
import { exigirFechaDelPago, exigirLineasValidas } from '../../../dominio/registro-de-pago.js';
import { puedeFaltarLaRetencion } from '../../../dominio/retencion-por-confirmar.js';
import { EvaluadorDeBancarizacion } from '../efectivo/evaluador-de-bancarizacion.js';
import { fechaMinimaDeLasLineas, sumaDe } from '../pagos/comunes-del-registro.js';
import type { LineaRevisada } from '../pagos/dependencias-de-pagos.js';
import { GuardadorDelPago } from '../pagos/guardador-del-pago.js';
import { RevisorDeAutorizador } from '../pagos/revisor-de-autorizador.js';
import { RevisorDelPago } from '../pagos/revisor-del-pago.js';
import { AseguradorDeContrasena } from './asegurador-de-contrasena.js';
import type { DependenciasDePagarConCompensacion } from './dependencias-de-compensacion.js';

/**
 * La mitad por pagar de una compensación: un pago que no mueve dinero, a cargos autorizados del proveedor. No autoriza
 * nada, no publica eventos y corre dentro de la transacción de quien lo ordena. Toma el turno del proveedor antes que
 * todo, pasa por la regla «quien autorizó no paga» como una nota de débito sin cuenta y descuenta la retención igual que
 * cualquier pago.
 */
export class PagarConCompensacion {
  private readonly revisor: RevisorDelPago;
  private readonly guardador: GuardadorDelPago;
  private readonly autorizador: RevisorDeAutorizador;
  private readonly contrasena: AseguradorDeContrasena;
  private readonly bancarizacion: EvaluadorDeBancarizacion;

  constructor(private readonly dependencias: DependenciasDePagarConCompensacion) {
    this.revisor = new RevisorDelPago(dependencias);
    this.guardador = new GuardadorDelPago(dependencias);
    this.autorizador = new RevisorDeAutorizador(dependencias.bancos);
    this.contrasena = new AseguradorDeContrasena(dependencias);
    this.bancarizacion = new EvaluadorDeBancarizacion(dependencias);
  }

  /**
   * @throws PagoSinDocumentos, DemasiadosDocumentosEnPago, CargoNoDisponible, DocumentoSinAutorizar, PagoMayorQueElSaldo,
   * FechaInvalidaDelPago, AutorizadorNoPaga, RetencionPorConfirmarAlPagar y lo que rechace la contraseña.
   */
  ejecutar(operador: Operador, pedido: PagoDeCompensacion): Promise<PagoDeCompensacionHecho> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.dependencias.bloqueoDeBancarizacion.bloquear([pedido.proveedorId]);
      exigirLineasValidas(pedido.lineas);
      // Antes de bloquear contraseñas y cargos: es el orden que sigue crear una contraseña.
      const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
      const contrasenaCreadaId = await this.contrasena.asegurar(operador, pedido);
      const previas = await this.revisor.revisar(pedido.proveedorId, pedido.lineas);
      exigirFechaDelPago(pedido.fecha, fechaMinimaDeLasLineas(previas, fechaDeInicio));
      const beneficiario = await this.beneficiario(pedido.proveedorId, previas);
      await this.exigirOtroAutorizador(operador, { pedido, previas, beneficiario });
      await this.exigirRetencionConfirmada(pedido, previas);
      // Antes de guardar, para que lo pagado en el mes no cuente este mismo pago.
      const { fecha } = pedido;
      const bancarizacion = await this.umbral(operador, { previas, fecha, fechaDeInicio });
      const guardado = await this.guardar(operador, { pedido, previas, beneficiario, fechaDeInicio });
      return { pagoId: guardado.pagoId, contrasenaCreadaId, renglones: guardado.renglones, bancarizacion };
    });
  }

  private async umbral(
    operador: Operador,
    por: { previas: readonly LineaRevisada[]; fecha: string; fechaDeInicio: string | null },
  ): Promise<BancarizacionDeCompensacion> {
    const { previas: lineas, fecha, fechaDeInicio } = por;
    const proveedorId = lineas[0]!.fila.documento.proveedorId;
    const montoCentavos = await this.bancarizacion.antesDeRetenciones(lineas);
    const consulta = { proveedorId, fecha, fechaDeInicio, montoCentavos, lineas };
    const { motivo, efecto, pagadoEnElMesCentavos } = await this.bancarizacion.consultar(operador, consulta);
    return { motivo, efecto, sumaDelMesCentavos: pagadoEnElMesCentavos + montoCentavos };
  }

  /** No hay banco, pero la separación de funciones es la de una nota de débito: compensar también es pagar. */
  private exigirOtroAutorizador(
    operador: Operador,
    por: { pedido: PagoDeCompensacion; previas: readonly LineaRevisada[]; beneficiario: string },
  ): Promise<void> {
    const { pedido, previas, beneficiario } = por;
    const montoCentavos = sumaDe(previas);
    const pago = { tipo: 'nota_de_debito' as const, beneficiario, montoCentavos, fecha: pedido.fecha };
    return this.autorizador.exigir(operador, { lineas: previas, pago });
  }

  private async exigirRetencionConfirmada(pedido: PagoDeCompensacion, previas: readonly LineaRevisada[]) {
    if (pedido.confirmoSinRetencion) return;
    const retiene = await this.dependencias.empresaQueRetiene.en(pedido.fecha);
    const sinRetencion = previas.filter(({ fila }) => puedeFaltarLaRetencion(fila.documento, retiene));
    if (sinRetencion.length > 0) {
      throw new RetencionPorConfirmarAlPagar(sinRetencion.map(({ fila }) => etiquetaDe(fila.documento)));
    }
  }

  private async guardar(
    operador: Operador,
    por: {
      pedido: PagoDeCompensacion;
      previas: LineaRevisada[];
      beneficiario: string;
      fechaDeInicio: string | null;
    },
  ): Promise<{ pagoId: string; renglones: RenglonPagadoPorCompensacion[] }> {
    const { pedido, previas, beneficiario, fechaDeInicio } = por;
    const bloqueado = await this.revisor.bloquearYRevisar(pedido.proveedorId, pedido.lineas, previas);
    const pagoId = crypto.randomUUID();
    const { fecha, proveedorId, numero, conEscritura } = pedido;
    const { dto } = await this.guardador.guardar(operador, {
      pedido: { forma: 'compensacion', proveedorId, referencia: numero, aplicaciones: [], conEscritura },
      ...{ pagoId, fecha, hoy: await this.dependencias.reloj.hoy(operador), beneficiario, fechaDeInicio },
      ...{ movimiento: null, bloqueado, diferencias: [] },
    });
    return { pagoId, renglones: renglonesDe(bloqueado.lineas, dto.aplicaciones) };
  }

  private async beneficiario(proveedorId: string, lineas: readonly LineaRevisada[]): Promise<string> {
    const ids = lineas.map(({ fila }) => fila.documento.id);
    const nombre = await this.dependencias.nombreDelNit.de(proveedorId, ids);
    if (nombre === null) throw new ProveedorSinNombreDelNit();
    return nombre;
  }
}

function renglonesDe(
  lineas: readonly LineaRevisada[],
  aplicaciones: ReadonlyArray<{ documentoId: string; retencionDescontada: string }>,
): RenglonPagadoPorCompensacion[] {
  const retenido = new Map(
    aplicaciones.map(({ documentoId, retencionDescontada }) => [documentoId, aCentavos(retencionDescontada)]),
  );
  return lineas.map(({ fila: { documento }, montoCentavos, saldoCentavos }) => ({
    cargoId: documento.id,
    etiqueta: etiquetaDe(documento),
    montoCentavos,
    saldoAnteriorCentavos: saldoCentavos,
    retencionDescontadaCentavos: retenido.get(documento.id) ?? 0,
    autorizadoPor: documento.autorizadoPor,
  }));
}
