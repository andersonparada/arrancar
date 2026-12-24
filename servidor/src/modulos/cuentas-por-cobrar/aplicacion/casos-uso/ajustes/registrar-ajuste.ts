import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { exigirDiferenciaMenor, type AjusteNuevo } from '../../../dominio/ajuste-de-saldo.js';
import { CargoNoDisponible } from '../../../dominio/errores-de-aplicaciones.js';
import { AjusteRegistrado } from '../../../dominio/eventos-de-saldo.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { exigirFechaDeSaldo } from '../../../dominio/saldo-a-favor.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { exigirQueYaCaben } from '../../apoyo/saldo-reabierto.js';
import { datosDelEvento } from '../../apoyo/ajustes/anular-el-ajuste.js';
import { ajustadoDe, type DependenciasDeAjustes } from '../../apoyo/ajustes/dependencias-de-ajustes.js';
import { ajusteDto, type AjusteDto } from '../../dto/ajuste.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeAjuste {
  documentoId: string;
  monto: string;
  motivo: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
}

/**
 * Perdona una diferencia menor de un cargo (§6.8 de cartera), hasta el tope de la empresa contando las que ya tiene.
 * No sustituye la nota de crédito.
 */
export class RegistrarAjuste extends CasoDeUsoConFuncion<PeticionDeAjuste, AjusteDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, CargoNoDisponible, MontoDeAjusteInvalido, AjusteMayorQueElSaldo,
   * DiferenciaMenorSobreElTope, FechaDeAplicacionInvalida
   */
  protected async correr(operador: Operador, pedido: PeticionDeAjuste): Promise<AjusteDto> {
    const nuevo = await this.revisar(operador, pedido);
    const { ajustes, libro, publicadorEventos } = this.dependencias;
    const ajuste = await ajustes.agregar(nuevo.ajuste);
    if (nuevo.documento.documentoId) await libro.marcar(operador, nuevo.documento.documentoId, true);
    await publicadorEventos.publicar([new AjusteRegistrado(datosDelEvento(operador, ajuste))]);
    return ajusteDto(ajuste);
  }

  private async revisar(
    operador: Operador,
    pedido: PeticionDeAjuste,
  ): Promise<{ ajuste: AjusteNuevo; documento: DocumentoPorCobrar }> {
    const motivo = motivoValido(pedido.motivo);
    const documento = await this.cargo(pedido.documentoId);
    const montoCentavos = aCentavos(pedido.monto);
    const { ajustes, tope } = this.dependencias;
    exigirDiferenciaMenor({
      documento,
      montoCentavos,
      saldoCentavos: await this.saldoDe(documento.id),
      ajustadoCentavos: await ajustadoDe(ajustes, documento.id),
      topeCentavos: await tope.topeDeDiferenciaMenorCentavos(operador),
      campo: 'monto',
    });
    const fecha = await this.fechaDe(operador, pedido, { documento, montoCentavos });
    const base = { id: crypto.randomUUID(), clienteId: documento.clienteId, documentoId: documento.id };
    return { ajuste: { ...base, montoCentavos, fecha, motivo, cobroId: null }, documento };
  }

  private async fechaDe(
    operador: Operador,
    pedido: PeticionDeAjuste,
    { documento, montoCentavos }: { documento: DocumentoPorCobrar; montoCentavos: number },
  ): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDeSaldo(fecha, hoy, { documentos: [documento] });
    const deudaInicial = hayDeSaldoInicial([documento]);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, deudaInicial });
    await exigirQueYaCaben(this.dependencias.cabida, [{ cargoId: documento.id, montoCentavos }], { fecha, hoy });
    return fecha;
  }

  private async cargo(documentoId: string): Promise<DocumentoPorCobrar> {
    const documento = await this.dependencias.documentos.buscarPorId(documentoId, true);
    if (!documento) throw new RecursoNoEncontrado('El documento');
    if (documento.clase !== 'cargo' || documento.estado !== 'vigente') {
      throw new CargoNoDisponible(etiquetaDe(documento), 0);
    }
    return documento;
  }

  private async saldoDe(documentoId: string): Promise<number> {
    const fila = await this.dependencias.consultas.buscar(documentoId);
    if (!fila) throw new RecursoNoEncontrado('El documento');
    return fila.saldoCentavos;
  }
}
