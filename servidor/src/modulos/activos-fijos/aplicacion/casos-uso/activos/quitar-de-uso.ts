import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Activo } from '../../../dominio/activo.js';
import { ActivoConLibrosUsados } from '../../../dominio/errores-de-depreciacion.js';
import { ActivoConDivisiones } from '../../../dominio/errores-de-division.js';
import { ActivoConMejoras } from '../../../dominio/errores-de-mejora.js';
import { ActivoDeSaldoInicial } from '../../../dominio/errores-de-saldo-inicial.js';
import { ActivoDevueltoAConstruccion } from '../../../dominio/eventos.js';
import type { ActivoFichaDto } from '../../dto/activo.dto.js';
import type { DependenciasDeQuitarDeUso } from './dependencias-de-uso.js';
import { exigirSinOrigenAjeno } from '../../../dominio/origen-de-activo.js';

export class QuitarDeUso {
  constructor(private readonly dependencias: DependenciasDeQuitarDeUso) {}

  /**
   * Deshace «poner en uso»: el activo vuelve a construcción y se borran sus tramos. Queda en la auditoría como
   * `devolver`, con la ficha como estaba (con sus tramos).
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws ActivoDeSaldoInicial si sus tramos son los del saldo inicial (se corrigen en Saldos iniciales).
   * @throws ActivoSinLibros si no es un activo del balance en uso.
   * @throws ActivoConMejoras si tiene mejoras o costos posteriores sin anular.
   * @throws ActivoConDivisiones si tiene tramos de una división vigente.
   * @throws ActivoConLibrosUsados si un cierre mensual ya usó sus tramos.
   */
  private async conTramosDeSaldoInicial(activoId: string): Promise<boolean> {
    const vigentes = await this.dependencias.tramos.vigentesDeActivo(activoId);
    return vigentes.some((tramo) => tramo.causa === 'saldo_inicial');
  }

  /** Los tramos de una división son de la división: se anula ella antes (AFI-5). */
  private async conDivisiones(activoId: string): Promise<boolean> {
    const vigentes = await this.dependencias.tramos.vigentesDeActivo(activoId);
    return vigentes.some((tramo) => tramo.causa === 'division');
  }

  /** Las mejoras y los costos posteriores se anulan antes: sus costos son del activo y sus tramos, de la mejora. */
  private async conMejoras(activoId: string): Promise<boolean> {
    const vigentes = await this.dependencias.tramos.vigentesDeActivo(activoId);
    return vigentes.some((tramo) => tramo.causa === 'mejora' || tramo.causa === 'costo_posterior');
  }

  ejecutar(operador: Operador, activoId: string): Promise<ActivoFichaDto> {
    const { unidadDeTrabajo, repositorio, consultas, tramos, cierres, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cierres.bloquear('compartido');
      const [activo] = await repositorio.buscarBloqueando([activoId]);
      if (!activo) throw new RecursoNoEncontrado('El activo');
      exigirSinOrigenAjeno(activo);
      if (await this.conTramosDeSaldoInicial(activoId)) throw new ActivoDeSaldoInicial();
      if (await this.conMejoras(activoId)) throw new ActivoConMejoras();
      if (await this.conDivisiones(activoId)) throw new ActivoConDivisiones();
      const anterior = await consultas.obtener(activoId);
      if (await cierres.usaronTramosDelActivo(activoId)) throw new ActivoConLibrosUsados();
      activo.quitarDeUso();
      await tramos.eliminarDeActivo(activoId);
      await repositorio.guardar(activo);
      await auditoria.registrar({
        recurso: 'activos-fijos.activos',
        registroId: activoId,
        accion: 'devolver',
        anterior,
      });
      await this.avisar(operador, activo);
      return consultas.obtener(activoId);
    });
  }

  /** Avisa a Contabilidad, dentro de la transacción, que el costo vuelve a «construcciones en curso». */
  private async avisar(operador: Operador, activo: Activo): Promise<void> {
    const { publicadorEventos, clases, reloj } = this.dependencias;
    const propiedades = activo.instantanea();
    const clase = await clases.buscar(Identificador.desde(propiedades.claseId));
    const fecha = await reloj.hoy(operador);
    await publicadorEventos.publicar([
      new ActivoDevueltoAConstruccion({
        empresaId: operador.empresaId,
        activoId: propiedades.id.valor,
        claseId: propiedades.claseId,
        incisoFiscal: clase!.instantanea().incisoFiscal,
        localidadId: propiedades.localidadId,
        departamentoId: propiedades.departamentoId,
        fecha,
        periodo: `${fecha.slice(0, 7)}-01`,
      }),
    ]);
  }
}
