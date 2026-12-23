import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirLineasValidas } from '../../../dominio/aplicacion-de-abono.js';
import { CargoYaAplicadoPorEsteCobro } from '../../../dominio/errores-de-saldos.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { SaldoAFavorAplicado } from '../../../dominio/eventos-de-saldo.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import {
  exigirCobroConSaldo,
  exigirFechaDeSaldo,
  exigirMismaClase,
  exigirQueCabeElSaldoAFavor,
  type CargoConDeuda,
  type CobroConSaldo,
} from '../../../dominio/saldo-a-favor.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { cargosConDeuda } from '../../apoyo/saldo-a-favor/cargos-para-saldo.js';
import type { DependenciasDeSaldoAFavor } from '../../apoyo/saldo-a-favor/dependencias-de-saldo-a-favor.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeSaldoAFavor {
  cobroId: string;
  /** La del acuerdo (`AAAA-MM-DD`); hoy si falta. */
  fecha?: string | undefined;
  /** Dinero como texto con dos decimales. */
  aplicaciones: Array<{ cargoId: string; monto: string }>;
}

interface Aplicacion {
  cobro: CobroConSaldo;
  cargos: Map<string, CargoConDeuda>;
  lineas: AplicacionACargo[];
  fecha: string;
}

/**
 * Aplica lo que un recibo dejó a favor del cliente a uno o varios de sus cargos, todo o nada (§8.6 de cartera). Entre
 * clases distintas (control y fiscal) se necesita un cruce. Bloquea el recibo y después los cargos en orden de id.
 */
export class AplicarSaldoAFavor extends CasoDeUsoConFuncion<PeticionDeSaldoAFavor, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeSaldoAFavor) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, CobroSinSaldoAFavor, CargoNoDisponible, ClasesDistintasSinCruce,
   * CargoYaAplicadoPorEsteCobro, AplicacionMayorQueElSaldo, SaldoAFavorInsuficiente, FechaDeAplicacionInvalida
   */
  protected async correr(operador: Operador, pedido: PeticionDeSaldoAFavor): Promise<CobroConDetalleDto> {
    const lineas = pedido.aplicaciones.map(({ cargoId, monto }) => ({ cargoId, montoCentavos: aCentavos(monto) }));
    exigirLineasValidas(lineas);
    const aplicacion = await this.revisar(operador, pedido, lineas);
    await this.guardar(operador, aplicacion);
    return detalleDelCobro(this.dependencias.lecturas, pedido.cobroId);
  }

  private async revisar(
    operador: Operador,
    pedido: PeticionDeSaldoAFavor,
    lineas: AplicacionACargo[],
  ): Promise<Aplicacion> {
    const { saldos, reloj } = this.dependencias;
    const cobro = await saldos.bloquear(pedido.cobroId);
    if (!cobro) throw new RecursoNoEncontrado('El cobro');
    exigirCobroConSaldo(cobro);
    const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
    const cargos = await cargosConDeuda(this.dependencias, cobro.clienteId, indices);
    lineas.forEach(({ cargoId }, indice) => exigirMismaClase(cobro, cargos.get(cargoId)!.documento, indice));
    exigirQueCabeElSaldoAFavor(cobro, cargos, lineas);
    await this.exigirSinAplicacionPrevia(cobro.id, lineas);
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    const emisiones = [...cargos.values()].map(({ documento }) => documento.fechaEmision);
    exigirFechaDeSaldo(fecha, hoy, [cobro.fecha, ...emisiones]);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, {
      fecha,
      deudaInicial: hayDeSaldoInicial([...cargos.values()].map(({ documento }) => documento)),
      favorInicial: cobro.forma === 'saldo_inicial',
    });
    return { cobro, cargos, lineas, fecha };
  }

  private async exigirSinAplicacionPrevia(cobroId: string, lineas: readonly AplicacionACargo[]): Promise<void> {
    const previos = new Set(await this.dependencias.saldos.cargosAplicados(cobroId));
    const indice = lineas.findIndex(({ cargoId }) => previos.has(cargoId));
    if (indice >= 0) throw new CargoYaAplicadoPorEsteCobro(`aplicaciones.${indice}.cargoId`);
  }

  private async guardar(operador: Operador, { cobro, cargos, lineas, fecha }: Aplicacion): Promise<void> {
    const { saldos, libro, publicadorEventos } = this.dependencias;
    const comun = { cobroId: cobro.id, clienteId: cobro.clienteId, fecha, cruceId: null };
    await saldos.agregarAplicaciones(lineas.map((linea) => ({ ...comun, ...linea })));
    for (const { documento } of cargos.values()) {
      if (documento.documentoId) await libro.marcar(operador, documento.documentoId, true);
    }
    await publicadorEventos.publicar(
      lineas.map((linea) => new SaldoAFavorAplicado({ empresaId: operador.empresaId, ...comun, ...linea })),
    );
  }
}
