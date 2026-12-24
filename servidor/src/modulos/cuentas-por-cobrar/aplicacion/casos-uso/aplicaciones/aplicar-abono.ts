import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirAbonoQueSeAplica,
  exigirCargoDisponible,
  exigirDineroYaLibre,
  exigirFechaDeAplicacion,
  exigirLineasValidas,
  exigirMontosQueCaben,
  type AbonoConSaldoParaAplicar,
  type CargoConSaldoParaAplicar,
} from '../../../dominio/aplicacion-de-abono.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { CargoNoDisponible, CargoYaAplicadoPorEsteAbono } from '../../../dominio/errores-de-aplicaciones.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import { exigirQueYaCaben } from '../../apoyo/saldo-reabierto.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { dtoDelDocumento, documentoBloqueado } from '../../apoyo/documentos/dependencias-de-documentos.js';
import type { DocumentoPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import { filaExistente, type DependenciasDeAplicar } from '../../apoyo/aplicaciones/dependencias-de-aplicaciones.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeAplicacion {
  abonoId: string;
  /** La del acuerdo (`AAAA-MM-DD`); hoy si falta. */
  fecha?: string;
  /** Dinero como texto con dos decimales. */
  aplicaciones: Array<{ cargoId: string; monto: string }>;
}

interface DatosParaGuardar {
  abono: AbonoConSaldoParaAplicar;
  cargos: Map<string, CargoConSaldoParaAplicar>;
  lineas: readonly AplicacionACargo[];
  fechaPedida: string | undefined;
}

/**
 * Aplica a mano el saldo libre de una nota de crédito o de abono a uno o varios cargos del mismo cliente, todo o nada,
 * en una sola transacción. Bloquea el abono y después los cargos en orden de id (para no cruzarse con otra aplicación o
 * con un cobro), avisa a Libro de ventas que cada cargo ya tiene aplicaciones y devuelve el abono con su saldo libre. Es
 * un alta (queda `creado_por`): no audita.
 */
export class AplicarAbono extends CasoDeUsoConFuncion<PeticionDeAplicacion, DocumentoPorCobrarDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeAplicar) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado si el abono no existe.
   * @throws NoEsAbonoConSaldo, CargoNoDisponible, CargoYaAplicadoPorEsteAbono, CargoRepetido, MontoDeAplicacionInvalido, AplicacionMayorQueElSaldo,
   * AplicacionMayorQueElSaldoLibre, FechaDeAplicacionInvalida
   */
  protected async correr(operador: Operador, pedido: PeticionDeAplicacion): Promise<DocumentoPorCobrarDto> {
    const lineas = pedido.aplicaciones.map(({ cargoId, monto }) => ({ cargoId, montoCentavos: aCentavos(monto) }));
    exigirLineasValidas(lineas);
    const abono = await this.cargarAbono(pedido.abonoId);
    const cargos = await this.cargarCargos(abono, lineas);
    exigirMontosQueCaben(abono, cargos, lineas);
    await this.exigirSinAplicacionPrevia(abono, lineas);
    await this.guardar(operador, { abono, cargos, lineas, fechaPedida: pedido.fecha });
    return dtoDelDocumento(this.dependencias, operador, abono.documento.id);
  }

  /** Guarda las aplicaciones con su fecha y avisa a Libro de ventas que cada cargo ya tiene aplicaciones. */
  private async guardar(operador: Operador, { abono, cargos, lineas, fechaPedida }: DatosParaGuardar): Promise<void> {
    const { aplicaciones, libro, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const fecha = fechaPedida ?? hoy;
    const documentos = [abono.documento, ...[...cargos.values()].map(({ documento }) => documento)];
    exigirFechaDeAplicacion(fecha, hoy, documentos);
    await this.exigirFechaPosible(operador, { abono, cargos, lineas, fecha, hoy });
    await aplicaciones.agregar(
      lineas.map(({ cargoId, montoCentavos }) => ({
        abonoId: abono.documento.id,
        cargoId,
        clienteId: abono.documento.clienteId,
        montoCentavos,
        fecha,
      })),
    );
    for (const { documento } of cargos.values()) {
      if (documento.documentoId) await libro.marcar(operador, documento.documentoId, true);
    }
  }

  /** Ni antes de que el dinero quedara libre o de que empiece la carga, ni antes de que quepa en cada cargo. */
  private async exigirFechaPosible(
    operador: Operador,
    { abono, cargos, lineas, fecha, hoy }: Omit<DatosParaGuardar, 'fechaPedida'> & { fecha: string; hoy: string },
  ): Promise<void> {
    exigirDineroYaLibre(fecha, await this.liberadoEl(abono.documento.id));
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, {
      fecha,
      deudaInicial: hayDeSaldoInicial([...cargos.values()].map(({ documento }) => documento)),
      favorInicial: hayDeSaldoInicial([abono.documento]),
    });
    await exigirQueYaCaben(this.dependencias.cabida, lineas, { fecha, hoy });
  }

  private liberadoEl(abonoId: string): Promise<string | null> {
    return this.dependencias.liberaciones.ultima([{ cobroId: null, abonoId }]);
  }

  /** La base no admite dos aplicaciones vigentes del mismo abono al mismo cargo: se avisa antes de insertar. */
  private async exigirSinAplicacionPrevia(
    abono: AbonoConSaldoParaAplicar,
    lineas: readonly AplicacionACargo[],
  ): Promise<void> {
    const previos = new Set(await this.dependencias.aplicaciones.cargosConAplicacionVigente(abono.documento.id));
    const indice = lineas.findIndex(({ cargoId }) => previos.has(cargoId));
    if (indice >= 0) throw new CargoYaAplicadoPorEsteAbono(indice);
  }

  private async cargarAbono(abonoId: string): Promise<AbonoConSaldoParaAplicar> {
    const { documentos, consultas } = this.dependencias;
    const documento = await documentoBloqueado(documentos, abonoId);
    exigirAbonoQueSeAplica(documento);
    const fila = await filaExistente(consultas, abonoId);
    return { documento, saldoLibreCentavos: fila.saldoCentavos };
  }

  /** Bloquea los cargos en orden de id y los lee ya bloqueados. */
  private async cargarCargos(
    abono: AbonoConSaldoParaAplicar,
    lineas: readonly AplicacionACargo[],
  ): Promise<Map<string, CargoConSaldoParaAplicar>> {
    const { documentos, consultas } = this.dependencias;
    const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
    const cargos = new Map<string, CargoConSaldoParaAplicar>();
    for (const id of [...indices.keys()].sort()) {
      const indice = indices.get(id)!;
      const documento = await documentos.buscarPorId(id, true);
      if (!documento) throw new CargoNoDisponible(null, indice);
      exigirCargoDisponible(abono.documento, documento, indice);
      cargos.set(id, { documento, saldoCentavos: (await filaExistente(consultas, id)).saldoCentavos });
    }
    return cargos;
  }
}
