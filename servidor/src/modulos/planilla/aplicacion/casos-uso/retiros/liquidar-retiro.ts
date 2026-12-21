import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DestinoDelFaltante, RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { RetiroLiquidado } from '../../../dominio/pagos/eventos-de-pago.js';
import {
  exigirDestinoDelFaltante,
  exigirEntregasCompletas,
  exigirLiquidacionCuadrada,
  exigirCobroPermitido,
  exigirTerceroDelCustodio,
  exigirTerceroExistente,
  exigirRetiroAbierto,
  sobranteDelRetiro,
} from '../../../dominio/pagos/reglas-de-retiro.js';
import {
  exigirQuienPuedeDejarFaltante,
  type ConflictoDeFunciones,
} from '../../../dominio/pagos/reglas-de-separacion.js';
import type { RetiroDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { MovimientoCreado } from '../../puertos/puertos-de-pagos.js';
import {
  exigirMontosParaPagar,
  fechaDeOperacion,
  RECURSO_DE_RETIROS,
  retiroParaModificar,
  type DependenciasDePagos,
} from '../pagos/dependencias-de-pagos.js';
import { fichaDelRetiro, fichaDelRetiroPorId } from '../pagos/ficha-del-pago.js';
import { datosDelEventoDeRetiro } from './datos-del-evento-de-retiro.js';
import { DesgloseDelRetiro } from './desglose-del-retiro.js';
import { conflictoDelOperador, dejarRastroDeSeparacion, separacionDelRetiro } from './separacion-del-retiro.js';

export interface SolicitudDeLiquidacion {
  /** Lo que se deposita de vuelta, con dos decimales. */
  devuelto: string;
  /** La cuenta del depósito; por omisión la del retiro. */
  cuentaBancariaId?: string | null;
  /** El número de la boleta de depósito. */
  referencia?: string | null;
  /** Lo que falta, con dos decimales; con su motivo (de 10 a 300 caracteres). */
  faltante: string;
  motivoDeFaltante?: string | null;
  /** A dónde va el faltante: `cuenta_por_cobrar_al_custodio` o `perdida`; obligatorio si hay faltante. */
  destinoDelFaltante?: DestinoDelFaltante | null;
  /** El tercero del custodio; obligatorio si el faltante se le cobra. */
  custodioTerceroId?: string | null;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
}

interface LiquidacionRevisada {
  devueltoCentavos: number;
  faltanteCentavos: number;
  motivoDeFaltante: string | null;
  destinoDelFaltante: DestinoDelFaltante | null;
  custodioTerceroId: string | null;
}

/**
 * Liquida un retiro abierto: lo que no se repartió (el monto menos los pagos vigentes) se devuelve (un depósito en
 * Bancos, sin flujo) o queda como faltante con su motivo (flujo de Operación). Lo devuelto más el faltante debe ser todo
 * el sobrante, y todo lo repartido ya debe estar entregado. Vuelve a fijar el reparto por concepto, audita `pagar` y
 * publica `planilla.retiro_liquidado` en la misma transacción. Dejar un faltante exige `planilla.pagos.anular` y, con
 * `planilla.retiros.separacion_de_funciones` en `bloquear` (o si Bancos aplica su aprobación), que quien liquida no sea el
 * custodio ni quien abrió el retiro con nota de débito (S1, S16); con `avisar` se permite con aviso y rastro. Cobrarle el
 * faltante al custodio exige su tercero (que el servidor revisa en la cuenta), queda guardado en el retiro y en la
 * auditoría, y la empresa puede apagarlo con `planilla.pagos.permitir_cobro_al_custodio`.
 */
export class LiquidarRetiro {
  private readonly desglose: DesgloseDelRetiro;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.desglose = new DesgloseDelRetiro(dependencias);
  }

  /**
   * @throws MontosSinPermiso, RecursoNoEncontrado, RetiroNoAbierto, RetiroConEntregasPendientes, LiquidacionNoCuadra,
   *   MotivoDeFaltanteObligatorio, DestinoDelFaltanteObligatorio, CobroAlCustodioNoPermitido, TerceroDelCustodioNoExiste, FaltanteSinPermiso,
   *   CustodioNoLiquidaFaltante, QuienAbrioNoLiquidaFaltante, FechaDePagoInvalida, PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { retiroId: string; solicitud: SolicitudDeLiquidacion; vista: VistaDeMontos; puedeAnular?: boolean },
  ): Promise<RetiroDto> {
    exigirMontosParaPagar(datos.vista);
    const { retiroId, solicitud, vista } = datos;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const retiro = await retiroParaModificar(this.dependencias.retiros, retiroId);
      exigirRetiroAbierto(retiro);
      const antes = await fichaDelRetiro(this.dependencias, retiro, { vista });
      const liquidacion = await this.revisar(operador, retiro, solicitud);
      const conflicto = await this.exigirQuienPuedeLiquidar(operador, {
        retiro,
        faltanteCentavos: liquidacion.faltanteCentavos,
        puedeAnular: datos.puedeAnular ?? false,
      });
      const avisos = await this.cerrar(operador, { retiro, antes, solicitud, liquidacion, conflicto });
      return fichaDelRetiroPorId(this.dependencias, retiroId, { vista, avisos });
    });
  }

  /** Deposita lo devuelto, guarda la liquidación y deja el rastro de la separación de funciones; devuelve los avisos. */
  private async cerrar(
    operador: Operador,
    datos: {
      retiro: RetiroDePlanilla;
      antes: RetiroDto;
      solicitud: SolicitudDeLiquidacion;
      liquidacion: LiquidacionRevisada;
      conflicto: ConflictoDeFunciones | null;
    },
  ) {
    const { retiro, antes, solicitud, liquidacion, conflicto } = datos;
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const devueltoCentavos = liquidacion.devueltoCentavos;
    const deposito = await this.depositar(operador, { retiro, solicitud, fecha, devueltoCentavos });
    await this.guardar(operador, { retiro, antes, fecha, liquidacion, deposito });
    return dejarRastroDeSeparacion(this.dependencias, { retiro, conflicto, motivo: liquidacion.motivoDeFaltante });
  }

  /** Un faltante pide permiso y separación de funciones; devuelve el conflicto permitido con `avisar`. */
  private async exigirQuienPuedeLiquidar(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; faltanteCentavos: number; puedeAnular: boolean },
  ) {
    const { retiro, faltanteCentavos, puedeAnular } = datos;
    const conflicto = conflictoDelOperador(operador, retiro);
    const separacion =
      faltanteCentavos > 0 && conflicto !== null
        ? await separacionDelRetiro(this.dependencias, { operador, retiro })
        : 'bloquear';
    return exigirQuienPuedeDejarFaltante({ faltanteCentavos, puedeAnular, conflicto, separacion });
  }

  /** Todo lo repartido está entregado y lo devuelto más el faltante es lo que sobró. */
  private async revisar(operador: Operador, retiro: RetiroDePlanilla, solicitud: SolicitudDeLiquidacion) {
    const { consultas } = this.dependencias;
    exigirEntregasCompletas(await consultas.entregasPendientesDelRetiro(retiro.id));
    const sobrante = sobranteDelRetiro(retiro, await consultas.repartidoDelRetiro(retiro.id));
    const devueltoCentavos = aCentavos(solicitud.devuelto);
    const faltanteCentavos = aCentavos(solicitud.faltante);
    const motivoDeFaltante = exigirLiquidacionCuadrada(sobrante, {
      devueltoCentavos,
      faltanteCentavos,
      motivoDeFaltante: solicitud.motivoDeFaltante ?? null,
    });
    const destinoDelFaltante = exigirDestinoDelFaltante(faltanteCentavos, solicitud.destinoDelFaltante);
    const custodioTerceroId = await this.revisarElCobroAlCustodio(operador, {
      destino: destinoDelFaltante,
      terceroId: solicitud.custodioTerceroId,
    });
    return { devueltoCentavos, faltanteCentavos, motivoDeFaltante, destinoDelFaltante, custodioTerceroId };
  }

  /**
   * Cobrar el faltante al custodio: la empresa debe permitirlo y el tercero debe existir en la cuenta (una consulta con la
   * seguridad por cuenta, porque la llave foránea simple no basta). El cobro es una cuenta por cobrar a ese tercero: nunca
   * se descuenta solo del salario (CT arts. 97 y 99).
   */
  private async revisarElCobroAlCustodio(
    operador: Operador,
    datos: { destino: DestinoDelFaltante | null; terceroId: string | null | undefined },
  ): Promise<string | null> {
    const { destino, terceroId } = datos;
    if (destino === 'cuenta_por_cobrar_al_custodio') {
      exigirCobroPermitido(await this.dependencias.politicas.permitirCobroAlCustodio(operador));
    }
    const custodioTerceroId = exigirTerceroDelCustodio(destino, terceroId);
    if (custodioTerceroId !== null) exigirTerceroExistente(await this.dependencias.terceros.existe(custodioTerceroId));
    return custodioTerceroId;
  }

  /** La nota de crédito con lo devuelto, a nombre del custodio y en la cuenta del retiro si no se elige otra. */
  private async depositar(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; solicitud: SolicitudDeLiquidacion; fecha: string; devueltoCentavos: number },
  ): Promise<MovimientoCreado | null> {
    const { retiro, solicitud, fecha, devueltoCentavos } = datos;
    if (devueltoCentavos === 0) return null;
    const { bancos } = this.dependencias;
    const cuentaBancariaId = solicitud.cuentaBancariaId ?? (await bancos.cuentaDelMovimiento(retiro.movimientoId));
    return bancos.registrarNota(operador, {
      tipo: 'credito',
      cuentaBancariaId: cuentaBancariaId!,
      documentoId: retiro.id,
      fecha,
      montoCentavos: devueltoCentavos,
      beneficiario: retiro.custodio,
      conceptos: [{ claveDeSistema: 'devolucion_de_efectivo_para_planilla', montoCentavos: devueltoCentavos }],
      ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
    });
  }

  private async guardar(
    operador: Operador,
    datos: {
      retiro: RetiroDePlanilla;
      antes: RetiroDto;
      fecha: string;
      liquidacion: LiquidacionRevisada;
      deposito: MovimientoCreado | null;
    },
  ): Promise<void> {
    const { retiro, antes, fecha, liquidacion, deposito } = datos;
    const { retiros, auditoria } = this.dependencias;
    await retiros.liquidar(retiro.id, datosDeLaLiquidacion(liquidacion, deposito));
    const liquidado = (await retiros.buscar(retiro.id))!;
    await this.desglose.fijar(operador, liquidado);
    const motivo = liquidacion.motivoDeFaltante;
    await auditoria.registrar({
      recurso: RECURSO_DE_RETIROS,
      registroId: retiro.id,
      accion: 'pagar',
      anterior: { ...antes, custodioTerceroId: liquidacion.custodioTerceroId },
      motivo,
    });
    await this.publicar(operador, { liquidado, fecha, custodioTerceroId: liquidacion.custodioTerceroId });
  }

  private async publicar(
    operador: Operador,
    datos: { liquidado: RetiroDePlanilla; fecha: string; custodioTerceroId: string | null },
  ): Promise<void> {
    const { liquidado: retiro, fecha, custodioTerceroId } = datos;
    const delEvento = await datosDelEventoDeRetiro(this.dependencias, { operador, retiro, fecha, custodioTerceroId });
    await this.dependencias.eventos.publicar([new RetiroLiquidado(delEvento)]);
  }
}

function datosDeLaLiquidacion(liquidacion: LiquidacionRevisada, deposito: MovimientoCreado | null) {
  return {
    sobranteCentavos: liquidacion.devueltoCentavos,
    faltanteCentavos: liquidacion.faltanteCentavos,
    motivoDeFaltante: liquidacion.motivoDeFaltante,
    destinoDelFaltante: liquidacion.destinoDelFaltante,
    custodioTerceroId: liquidacion.custodioTerceroId,
    movimientoDeDepositoId: deposito?.movimientoId ?? null,
  };
}
