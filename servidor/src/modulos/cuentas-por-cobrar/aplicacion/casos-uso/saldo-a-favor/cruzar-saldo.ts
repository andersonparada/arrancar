import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirLineasValidas, motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { CargoYaAplicadoPorEsteCobro } from '../../../dominio/errores-de-saldos.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { SaldoAFavorAplicado } from '../../../dominio/eventos-de-saldo.js';
import {
  exigirClasesDistintas,
  exigirCobroConSaldo,
  exigirFechaDeSaldo,
  exigirQueCabeElSaldoAFavor,
  type CobroConSaldo,
} from '../../../dominio/saldo-a-favor.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { cargosConDeuda } from '../../apoyo/saldo-a-favor/cargos-para-saldo.js';
import {
  RECURSO_DE_CRUCES,
  type DependenciasDeSaldoAFavor,
} from '../../apoyo/saldo-a-favor/dependencias-de-saldo-a-favor.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import type { Cruce } from '../../puertos/puertos-de-saldo-a-favor.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeCruce {
  cobroId: string;
  cargoId: string;
  monto: string;
  motivo: string;
  fecha?: string | undefined;
}

interface CruceRevisado {
  cobro: CobroConSaldo;
  documentoId: string | null;
  montoCentavos: number;
  fecha: string;
  motivo: string;
}

/**
 * Cruce de saldo entre clases (§24.8-I): un recibo de control paga un documento fiscal, o al revés, solo con este
 * documento de aplicación, numerado y auditado. El recibo original no se reescribe.
 */
export class CruzarSaldo extends CasoDeUsoConFuncion<PeticionDeCruce, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeSaldoAFavor) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, CobroSinSaldoAFavor, CargoNoDisponible, CruceInnecesario,
   * CargoYaAplicadoPorEsteCobro, AplicacionMayorQueElSaldo, SaldoAFavorInsuficiente, FechaDeAplicacionInvalida
   */
  protected async correr(operador: Operador, pedido: PeticionDeCruce): Promise<CobroConDetalleDto> {
    const revisado = await this.revisar(operador, pedido);
    const cruce = await this.guardarElCruce(revisado, pedido.cargoId);
    await this.aplicar(operador, cruce, revisado.documentoId);
    return detalleDelCobro(this.dependencias.lecturas, pedido.cobroId);
  }

  private async revisar(operador: Operador, pedido: PeticionDeCruce): Promise<CruceRevisado> {
    const { saldos, reloj } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const lineas = [{ cargoId: pedido.cargoId, montoCentavos: aCentavos(pedido.monto) }];
    exigirLineasValidas(lineas);
    const cobro = await saldos.bloquear(pedido.cobroId);
    if (!cobro) throw new RecursoNoEncontrado('El cobro');
    exigirCobroConSaldo(cobro);
    const cargos = await cargosConDeuda(this.dependencias, cobro.clienteId, new Map([[pedido.cargoId, 0]]));
    const { documento } = cargos.get(pedido.cargoId)!;
    exigirClasesDistintas(cobro, documento);
    exigirQueCabeElSaldoAFavor(cobro, cargos, lineas);
    if ((await saldos.cargosAplicados(cobro.id)).includes(pedido.cargoId)) {
      throw new CargoYaAplicadoPorEsteCobro('cargoId');
    }
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDeSaldo(fecha, hoy, { hechos: [cobro.fecha], documentos: [documento] });
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, {
      fecha,
      deudaInicial: hayDeSaldoInicial([documento]),
      favorInicial: cobro.forma === 'saldo_inicial',
    });
    return { cobro, documentoId: documento.documentoId, montoCentavos: lineas[0]!.montoCentavos, fecha, motivo };
  }

  private async guardarElCruce(revisado: CruceRevisado, cargoId: string): Promise<Cruce> {
    const { cruces, correlativos, auditoria } = this.dependencias;
    const { cobro, montoCentavos, fecha, motivo } = revisado;
    const { numero, anio } = await correlativos.siguiente(RECURSO_DE_CRUCES, fecha);
    const cruce = await cruces.agregar({
      numero,
      anioDeNumero: anio,
      clienteId: cobro.clienteId,
      cobroId: cobro.id,
      cargoId,
      montoCentavos,
      fecha,
      motivo,
    });
    const { montoCentavos: centavos, ...datos } = cruce;
    await auditoria.registrar({
      recurso: RECURSO_DE_CRUCES,
      registroId: cruce.id,
      accion: 'crear',
      anterior: { ...datos, monto: deCentavos(centavos) },
      motivo,
    });
    return cruce;
  }

  private async aplicar(operador: Operador, cruce: Cruce, documentoId: string | null): Promise<void> {
    const { saldos, libro, publicadorEventos } = this.dependencias;
    const { cobroId, cargoId, clienteId, montoCentavos, fecha } = cruce;
    const aplicacion = { cobroId, cargoId, clienteId, montoCentavos, fecha, cruceId: cruce.id };
    await saldos.agregarAplicaciones([aplicacion]);
    if (documentoId) await libro.marcar(operador, documentoId, true);
    await publicadorEventos.publicar([new SaldoAFavorAplicado({ empresaId: operador.empresaId, ...aplicacion })]);
  }
}
