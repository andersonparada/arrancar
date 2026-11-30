import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Conciliacion } from '../../../dominio/conciliacion.js';
import { HayUnaConciliacionAbierta } from '../../../dominio/errores.js';
import {
  CorteFueraDeOrden,
  CorteNoHaLlegado,
  CorteObligatorio,
  CuentaNoEsTarjeta,
} from '../../../dominio/errores-de-cortes.js';
import type { CorteDeTarjetaDto } from '../../dto/corte-de-tarjeta.dto.js';
import type { ConciliacionDto, SolicitudDeInicioDeConciliacion } from '../../dto/conciliacion.dto.js';
import { conciliadoHastaDeLaTarjeta } from '../../periodo-de-la-primera-conciliacion.js';
import { documentoDeLaConciliacion, type DependenciasDeConciliaciones } from './dependencias-de-conciliaciones.js';

/**
 * Inicia la conciliación de una tarjeta de crédito: es por corte, no por mes. El corte debe haber llegado y ser el
 * siguiente al último conciliado (que ya está autorizado). El saldo del estado de cuenta ya viene del corte, con el signo
 * de los libros.
 */
export class IniciarConciliacionDeTarjeta {
  constructor(private readonly dependencias: DependenciasDeConciliaciones) {}

  /**
   * Corre dentro de la unidad de trabajo de `IniciarConciliacion`.
   * @throws CorteObligatorio si no se eligió el corte; CuentaNoEsTarjeta si el corte es de otra cuenta.
   * @throws CorteNoHaLlegado, HayUnaConciliacionAbierta o CorteFueraDeOrden.
   */
  async iniciar(operador: Operador, solicitud: SolicitudDeInicioDeConciliacion): Promise<ConciliacionDto> {
    const { repositorio, cortes } = this.dependencias;
    if (!solicitud.corteId) throw new CorteObligatorio();
    const corte = await cortes.obtener(solicitud.corteId);
    if (corte.cuentaBancariaId !== solicitud.cuentaBancariaId) throw new CuentaNoEsTarjeta();
    await this.exigirQueHayaLlegado(operador, corte);
    await this.revisarOrden(operador, corte);
    const conciliacion = Conciliacion.crearDeCorte(
      Identificador.desde<'Empresa'>(operador.empresaId),
      corte.cuentaBancariaId,
      corte,
    );
    await repositorio.agregar(conciliacion);
    await this.marcarCompensados(conciliacion);
    return documentoDeLaConciliacion(operador, this.dependencias, conciliacion.id.valor);
  }

  private async exigirQueHayaLlegado(operador: Operador, corte: CorteDeTarjetaDto): Promise<void> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    if (corte.fechaDeCorte > hoy) throw new CorteNoHaLlegado();
  }

  /** El corte es el siguiente al último conciliado (o al de la carga inicial): no se salta ninguno, ni hay otra abierta. */
  private async revisarOrden(operador: Operador, corte: CorteDeTarjetaDto): Promise<void> {
    const { repositorio, cortes } = this.dependencias;
    const ultima = await repositorio.ultimaDeLaCuenta(corte.cuentaBancariaId);
    if (ultima && ultima.estado !== 'autorizada') throw new HayUnaConciliacionAbierta();
    const desde = await conciliadoHastaDeLaTarjeta(operador, this.dependencias, {
      cuentaBancariaId: corte.cuentaBancariaId,
      hastaDeLaUltima: ultima?.hasta ?? null,
    });
    const esperado = await cortes.siguienteDespuesDe(corte.cuentaBancariaId, desde);
    if (!esperado) throw new RecursoNoEncontrado('El corte');
    if (esperado.id !== corte.id) throw new CorteFueraDeOrden(esperado.fechaDeCorte);
  }

  /** Un original y su inverso que nunca pasaron por el banco no son partidas en tránsito: arrancan marcados juntos. */
  private async marcarCompensados(conciliacion: Conciliacion): Promise<void> {
    const { repositorio, consultas } = this.dependencias;
    const { cuentaBancariaId } = conciliacion.instantanea();
    const compensados = await consultas.paresCompensadosPendientes(
      cuentaBancariaId,
      conciliacion.finDelPeriodo(),
      conciliacion.id.valor,
    );
    if (compensados.length > 0) await repositorio.guardarMarcas(conciliacion.id.valor, compensados);
  }
}
