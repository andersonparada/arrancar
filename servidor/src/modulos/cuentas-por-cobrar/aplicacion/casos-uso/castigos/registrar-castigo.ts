import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CausaDeCastigo } from '../../../dominio/causas-de-castigo.js';
import {
  exigirCargoCastigable,
  exigirFechaDeCastigo,
  exigirMontoDeCastigo,
  type CastigoNuevo,
} from '../../../dominio/castigo.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { CastigoRegistrado } from '../../../dominio/eventos-de-castigos.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { datosDelCastigo } from '../../apoyo/castigos/datos-de-los-eventos.js';
import type { DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { leerCastigo, saldoDelCargo } from '../../apoyo/castigos/leer-castigo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import type { CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeCastigo {
  cargoId: string;
  monto: string;
  causa: CausaDeCastigo;
  motivo: string;
  respaldo: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
}

/**
 * Castiga el saldo incobrable de un cargo (§8.7 de cartera): baja lo que el cliente debe con su causa, motivo y
 * respaldo, copia el régimen de ISR y no toca el libro de ventas.
 */
export class RegistrarCastigo extends CasoDeUsoConFuncion<PeticionDeCastigo, CastigoDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, CargoNoDisponible, MontoDeCastigoInvalido, CastigoExcedeElSaldo,
   * FechaDeAplicacionInvalida, FechaAnteriorAlInicio
   */
  protected async correr(operador: Operador, pedido: PeticionDeCastigo): Promise<CastigoDto> {
    const { nuevo, cargo } = await this.revisar(operador, pedido);
    const { castigos, libro, publicadorEventos } = this.dependencias;
    const castigo = await castigos.agregar(nuevo);
    if (cargo.documentoId) await libro.marcar(operador, cargo.documentoId, true);
    await publicadorEventos.publicar([new CastigoRegistrado(datosDelCastigo(operador, castigo, cargo))]);
    return leerCastigo(this.dependencias, operador, castigo.id);
  }

  private async revisar(operador: Operador, pedido: PeticionDeCastigo) {
    const cargo = await this.dependencias.documentos.buscarPorId(pedido.cargoId, true);
    if (!cargo) throw new RecursoNoEncontrado('El documento');
    exigirCargoCastigable(cargo);
    const montoCentavos = aCentavos(pedido.monto);
    exigirMontoDeCastigo(cargo, montoCentavos, await saldoDelCargo(this.dependencias, cargo.id));
    const fecha = await this.fechaDe(operador, pedido, cargo);
    const { numerador, empresa } = this.dependencias;
    const { numero, anio } = await numerador.siguiente(fecha);
    const nuevo: CastigoNuevo = {
      ...{ id: crypto.randomUUID(), numero, anioDeNumero: anio, clienteId: cargo.clienteId, cargoId: cargo.id },
      ...{ fecha, montoCentavos, causa: pedido.causa, motivo: pedido.motivo.trim(), respaldo: pedido.respaldo.trim() },
      regimenIsr: await empresa.regimenIsr(operador.empresaId, fecha),
    };
    return { nuevo, cargo };
  }

  /** No antes de la emisión ni de lo ya recuperado de ese cargo (el saldo al corte no puede quedar negativo). */
  private async fechaDe(operador: Operador, pedido: PeticionDeCastigo, cargo: DocumentoPorCobrar): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    const recuperadas = await this.dependencias.castigos.fechasDeRecuperacionDelCargo(cargo.id);
    exigirFechaDeCastigo(fecha, hoy, [cargo.fechaEmision, ...recuperadas]);
    const deudaInicial = hayDeSaldoInicial([cargo]);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, deudaInicial });
    return fecha;
  }
}
