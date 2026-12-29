import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { CompensacionYaAnulada } from '../../../dominio/compensaciones/errores.js';
import { CompensacionAnulada } from '../../../dominio/compensaciones/eventos.js';
import { numeroDeCompensacion, RECURSO_DE_COMPENSACIONES } from '../../../dominio/compensaciones/compensacion.js';
import { acuerdoDeAnulacion, type RazonDeAnulacion, avisoDeOtroAnio } from '../../../dominio/compensaciones/reglas.js';
import { bloquearCargosDe } from '../../apoyo/cobros/candados-del-recibo.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { RECURSO_DE_COBROS } from '../../apoyo/cobros/dependencias-de-cobros.js';
import type { DependenciasDeAnularCompensacion } from '../../apoyo/compensaciones/dependencias-de-compensaciones.js';
import type { DetalleDeCompensacionDto } from '../../dto/compensacion.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { CompensacionLeida } from '../../puertos/puertos-de-compensaciones.js';
import { detalleDeCompensacion } from './leer-compensaciones.js';

export interface PeticionDeAnulacionDeCompensacion extends RazonDeAnulacion {
  id: string;
  motivo: string;
}

interface Baja {
  anterior: CompensacionLeida;
  detalle: DetalleDeCompensacionDto;
  motivo: string;
  referencia: string | null;
}

const AVISO_DE_ESCRITURA = 'Se hizo escritura pública: consulte con su notario cómo dejarla sin efecto.';

const avisosDeLaBaja = ({ tipoDeRespaldo, fecha }: CompensacionLeida, hoy: string): string[] => [
  ...(tipoDeRespaldo === 'escritura_publica' ? [AVISO_DE_ESCRITURA] : []),
  ...avisoDeOtroAnio(fecha, hoy),
];

/**
 * Anula una compensación entera: en una sola transacción, Cuentas por pagar anula su pago (primero, por el orden de
 * bloqueo) y aquí se anula el cobro, así los dos saldos vuelven. No hay anulación parcial ni edición. Queda anulada con
 * su motivo, la fecha de hoy y la auditoría; nunca se borra.
 */
export class AnularCompensacion extends CasoDeUsoConFuncion<
  PeticionDeAnulacionDeCompensacion,
  DetalleDeCompensacionDto
> {
  readonly requisito = exento(
    'Exige la cartera él mismo después de Cuentas por pagar, para no invertir el orden en que se bloquea',
  );

  constructor(private readonly dependencias: DependenciasDeAnularCompensacion) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, AnulacionSinAcuerdo, RecursoNoEncontrado, CompensacionYaAnulada */
  protected async correr(
    operador: Operador,
    pedido: PeticionDeAnulacionDeCompensacion,
  ): Promise<DetalleDeCompensacionDto> {
    const baja = await this.revisar(pedido);
    const fecha = await this.dependencias.reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    const { pagoId, contrasenaCreadaId } = baja.anterior;
    const motivo = baja.motivo;
    const { avisos } = await this.dependencias.pagos.anular(operador, { pagoId, contrasenaCreadaId, motivo });
    await this.dependencias.guardia.exigir('cartera');
    await this.anularElCobro(operador, baja);
    await this.anular(operador, baja);
    await this.avisar(operador, baja.anterior);
    const extra = avisosDeLaBaja(baja.anterior, fecha);
    return detalleDeCompensacion(this.dependencias, pedido.id, [...avisos, ...extra]);
  }

  private async avisar(operador: Operador, anterior: CompensacionLeida): Promise<void> {
    const { reloj, publicadorEventos } = this.dependencias;
    const { id, numero, anioDeNumero, clienteId, proveedorId, fecha, montoCentavos } = anterior;
    const datos = {
      ...{ empresaId: operador.empresaId, compensacionId: id, numero: numeroDeCompensacion(numero, anioDeNumero) },
      ...{ clienteId, proveedorId, fecha, montoCentavos, fechaDeAnulacion: await reloj.hoy(operador) },
    };
    await publicadorEventos.publicar([new CompensacionAnulada(datos)]);
  }

  private async revisar(pedido: PeticionDeAnulacionDeCompensacion): Promise<Baja> {
    const motivo = motivoValido(pedido.motivo);
    const referencia = acuerdoDeAnulacion(pedido);
    const { compensaciones, lecturas } = this.dependencias;
    await compensaciones.bloquear(pedido.id);
    const detalle = await detalleDeCompensacion(this.dependencias, pedido.id);
    if (detalle.estado === 'anulado') throw new CompensacionYaAnulada();
    return { anterior: (await lecturas.buscar(pedido.id))!, detalle, motivo, referencia };
  }

  private async anularElCobro(operador: Operador, { anterior, detalle, motivo }: Baja): Promise<void> {
    const { cobroId } = anterior;
    const { saldos, anulaciones, auditoria, reloj } = this.dependencias;
    await saldos.bloquear(cobroId);
    await bloquearCargosDe(this.dependencias, [cobroId]);
    const cargoIds = (await anulaciones.aplicacionesVigentes(cobroId)).map(({ cargoId }) => cargoId).sort();
    await auditoria.registrar({
      recurso: RECURSO_DE_COBROS,
      registroId: cobroId,
      accion: 'anular',
      anterior: { id: cobroId, forma: 'compensacion', monto: detalle.monto, fecha: detalle.fecha },
      motivo: `Compensación ${detalle.numero}: ${motivo}`.slice(0, 300),
    });
    const baja = { fecha: await reloj.hoy(operador), anuladoPor: operador.usuarioId, motivo, autorizacionId: null };
    await anulaciones.anular(cobroId, baja);
    for (const cargoId of cargoIds) await soltarCargo(this.dependencias, operador, cargoId);
  }

  private async anular(operador: Operador, { anterior, detalle, motivo, referencia }: Baja): Promise<void> {
    const { compensaciones, auditoria, reloj } = this.dependencias;
    await auditoria.registrar({
      recurso: RECURSO_DE_COMPENSACIONES,
      registroId: anterior.id,
      accion: 'anular',
      anterior: detalle,
      motivo,
    });
    await compensaciones.anular(anterior.id, {
      fecha: await reloj.hoy(operador),
      anuladoPor: operador.usuarioId,
      motivo,
      referenciaDeAnulacion: referencia,
    });
  }
}
