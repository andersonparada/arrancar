import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { CustodioInvalido, CustodioSinAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import { RetiroAbierto } from '../../../dominio/pagos/eventos-de-pago.js';
import { exigirMontoDeRetiro, nombreDelCustodio } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { RetiroDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { datosDelEventoDeRetiro } from './datos-del-evento-de-retiro.js';
import { entregasBloqueadas, type LecturaDeEntregas, type RetiroParaEvaluar } from './separacion-de-entregas.js';
import { exigirTopeDelRetiro } from './tope-del-retiro.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { MovimientoCreado } from '../../puertos/puertos-de-pagos.js';
import {
  CLAVE_DE_RETIROS,
  exigirBancos,
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  fechaDeOperacion,
  RECURSO_DE_RETIROS,
  type DependenciasDePagos,
} from '../pagos/dependencias-de-pagos.js';
import { fichaDelRetiroPorId } from '../pagos/ficha-del-pago.js';

interface BaseDelRetiro {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  /** El efectivo que se saca del banco, en quetzales con dos decimales. */
  monto: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  /** Opcional: si viene, debe ser el nombre del usuario custodio (el cheque sale siempre a su nombre, S14). */
  custodio?: string | null;
  /** El usuario que lleva el efectivo y, por eso, el único que marca las entregas (S14). Obligatorio. */
  custodioUsuarioId?: string | null;
}

/** Un cheque de la chequera, a nombre del usuario custodio (nunca al portador) y no negociable. */
export interface RetiroEnCheque extends BaseDelRetiro {
  forma: 'cheque';
  chequeraId: string;
  chequeId?: string | null;
}

/** Una nota de débito: retiro en ventanilla con boleta o en cajero; `referencia` es el número de la boleta. */
export interface RetiroEnNota extends BaseDelRetiro {
  forma: 'nota_de_debito';
  cuentaBancariaId: string;
  referencia?: string | null;
}

export type SolicitudDeRetiro = RetiroEnCheque | RetiroEnNota;

/**
 * Abre un retiro de efectivo para pagar sueldos (P-4): ordena a Bancos el cheque (a nombre del usuario custodio, no negociable) o
 * la nota de débito con el retiro como origen y el concepto «Efectivo para planilla», sin flujo hasta que se reparta.
 * Con `planilla.retiros.tope` en `por_pagar`, no deja retirar más de lo aprobado y pendiente de pago. Pregunta a Bancos si
 * aplicaría su aprobación y, si sí, avisa que el retiro tendrá la separación de funciones en `bloquear`.
 * Si Bancos lanza (saldo, chequera, mes conciliado), nada se guarda. Audita `pagar` y publica `planilla.retiro_abierto`.
 */
export class AbrirRetiro {
  constructor(private readonly dependencias: DependenciasDePagos & LecturaDeEntregas) {}

  /**
   * @throws MontosSinPermiso, RequiereBancos, MontoDeRetiroInvalido, RetiroPasaDelTope, CustodioInvalido, CustodioSinAlcance, FechaDePagoInvalida,
   *   PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: { solicitud: SolicitudDeRetiro; vista: VistaDeMontos }): Promise<RetiroDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const montoCentavos = exigirMontoDeRetiro(aCentavos(solicitud.monto));
    return ejecutarUnaVezEnPagos(
      this.dependencias,
      { operador, clave: solicitud.claveDeIdempotencia, operacion: 'abrir_retiro' },
      async () => {
        await exigirBancos(this.dependencias.bancos, operador);
        const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
        const custodio = await this.custodio(solicitud);
        const retiro = { forma: solicitud.forma, custodio: custodio.nombre, montoCentavos, fecha };
        await this.exigirTope(operador, { retiro, custodioUsuarioId: custodio.usuarioId });
        const avisos = await this.avisosDeAprobacion(operador, retiro);
        const retiroId = await this.guardar(operador, { solicitud, fecha, montoCentavos, custodio });
        return fichaDelRetiroPorId(this.dependencias, retiroId, { vista, avisos });
      },
    );
  }

  private async custodio(solicitud: SolicitudDeRetiro): Promise<{ nombre: string; usuarioId: string | null }> {
    const usuarioId = solicitud.custodioUsuarioId ?? null;
    if (usuarioId === null)
      throw new CustodioInvalido('Elija al usuario que lleva el efectivo: solo él marca las entregas.');
    const delUsuario = await this.dependencias.custodios.nombreDelUsuario(usuarioId);
    if (delUsuario === null) throw new CustodioInvalido();
    if (!(await this.dependencias.custodios.puedeEntregar(usuarioId, []))) throw new CustodioSinAlcance();
    return { nombre: nombreDelCustodio(solicitud.custodio, delUsuario), usuarioId };
  }

  /** Se pregunta a Bancos antes de medir el tope: si bloquea, los anticipos propios y del custodio no lo respaldan. */
  private async exigirTope(
    operador: Operador,
    { retiro, custodioUsuarioId }: { retiro: RetiroParaEvaluar; custodioUsuarioId: string | null },
  ): Promise<void> {
    const bloquea = await entregasBloqueadas(this.dependencias, operador, retiro);
    const registrantes = [operador.usuarioId, ...(custodioUsuarioId ? [custodioUsuarioId] : [])];
    const sinContarDe = bloquea ? registrantes : [];
    await exigirTopeDelRetiro(this.dependencias, { operador, montoCentavos: retiro.montoCentavos, sinContarDe });
  }

  /** Si Bancos aplicaría su aprobación, el retiro no admite que su custodio o quien lo abrió lo cierre con faltante. */
  private async avisosDeAprobacion(operador: Operador, retiro: RetiroParaEvaluar): Promise<AvisoDePago[]> {
    const { forma, custodio, montoCentavos, fecha } = retiro;
    const pago = { tipo: forma, beneficiario: custodio, montoCentavos, fecha };
    const decision = await this.dependencias.bancos.evaluarAprobacion(operador, pago);
    if (!decision.aplica) return [];
    return [{ codigo: 'retiro_con_separacion_estricta', detalle: `${decision.aprobadores}` }];
  }

  private async guardar(
    operador: Operador,
    datos: {
      solicitud: SolicitudDeRetiro;
      fecha: string;
      montoCentavos: number;
      custodio: { nombre: string; usuarioId: string | null };
    },
  ): Promise<string> {
    const { solicitud, fecha, montoCentavos, custodio } = datos;
    const id = crypto.randomUUID();
    const movimiento = await this.ordenarElRetiro(operador, { id, solicitud, fecha, montoCentavos, custodio });
    const { numero, anio } = await this.dependencias.correlativos.siguiente(CLAVE_DE_RETIROS, fecha);
    const retiro = { id, numero, anio, fecha, montoCentavos, forma: solicitud.forma };
    await this.dependencias.retiros.agregar({
      ...retiro,
      movimientoId: movimiento.movimientoId,
      custodio: custodio.nombre,
      custodioUsuarioId: custodio.usuarioId,
    });
    await this.dejarRastro(operador, id);
    return id;
  }

  /** Audita `pagar` con el retiro abierto y publica `planilla.retiro_abierto`, en la misma transacción. */
  private async dejarRastro(operador: Operador, retiroId: string): Promise<void> {
    const { retiros, auditoria, eventos } = this.dependencias;
    const abierto = (await retiros.buscar(retiroId))!;
    const registro = { recurso: RECURSO_DE_RETIROS, registroId: retiroId };
    await auditoria.registrar({ ...registro, accion: 'pagar', anterior: abierto });
    await eventos.publicar([
      new RetiroAbierto(
        await datosDelEventoDeRetiro(this.dependencias, { operador, retiro: abierto, fecha: abierto.fecha }),
      ),
    ]);
  }

  /** La orden a Bancos según la forma: emitir el cheque o registrar la nota de débito, con el retiro como origen. */
  private ordenarElRetiro(
    operador: Operador,
    datos: {
      id: string;
      solicitud: SolicitudDeRetiro;
      fecha: string;
      montoCentavos: number;
      custodio: { nombre: string };
    },
  ): Promise<MovimientoCreado> {
    const { solicitud } = datos;
    const { bancos } = this.dependencias;
    const base = baseDeLaOrden(datos);
    if (solicitud.forma === 'nota_de_debito') return bancos.registrarNota(operador, ordenDeNota(base, solicitud));
    return bancos.emitirCheque(operador, ordenDeCheque(base, solicitud));
  }
}

function ordenDeNota(base: ReturnType<typeof baseDeLaOrden>, solicitud: RetiroEnNota) {
  const referencia = solicitud.referencia ? { referencia: solicitud.referencia } : {};
  return { ...base, ...referencia, tipo: 'debito' as const, cuentaBancariaId: solicitud.cuentaBancariaId };
}

function ordenDeCheque(base: ReturnType<typeof baseDeLaOrden>, solicitud: RetiroEnCheque) {
  const chequeId = solicitud.chequeId ? { chequeId: solicitud.chequeId } : {};
  return { ...base, ...chequeId, chequeraId: solicitud.chequeraId, noNegociable: true };
}

/** Lo que llevan igual el cheque y la nota: el retiro como origen y todo el monto como «Efectivo para planilla». */
function baseDeLaOrden(datos: { id: string; fecha: string; montoCentavos: number; custodio: { nombre: string } }) {
  const { id, fecha, montoCentavos, custodio } = datos;
  return {
    documentoId: id,
    fecha,
    montoCentavos,
    beneficiario: custodio.nombre,
    conceptos: [{ claveDeSistema: 'efectivo_para_planilla' as const, montoCentavos }],
    esRetiroDeEfectivo: true,
  };
}
