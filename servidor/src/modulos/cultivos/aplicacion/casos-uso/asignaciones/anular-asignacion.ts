import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Asignacion } from '../../../dominio/asignacion.js';
import { BolsaSinSaldo } from '../../../dominio/errores-de-repartos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RentaEnEspecieAnulada } from '../../../dominio/eventos.js';
import type { AsignacionDto, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { datosDeEventoDeRenta } from './eventos-de-renta-en-especie.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import {
  datosDeEventoDeAsignacion,
  exigirCostos,
  publicarAnulacionDeAsignacion,
  type DependenciasDeAsignaciones,
} from './dependencias-de-asignaciones.js';

export class AnularAsignacion {
  constructor(private readonly dependencias: DependenciasDeAsignaciones) {}

  /**
   * Anula la asignación: agrega al auxiliar la fila contraria (no borra nada), anuncia la anulación y deja en la
   * auditoría la asignación como estaba. La fecha de la anulación es hoy, o la de la asignación si fuera posterior.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si la asignación no existe o el operador no la ve.
   * @throws LaborDeCicloCerrado si su ciclo está cerrado o anulado.
   * @throws AsignacionYaAnulada si ya estaba anulada.
   * @throws AsignacionInvalida si falta el motivo.
   */
  ejecutar(
    operador: Operador,
    entrada: { asignacionId: string; motivo: string; vista: Pick<VistaDeAsignaciones, 'verCostos'> },
  ): Promise<AsignacionDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      const asignacion = await repositorio.buscarBloqueando(Identificador.desde(entrada.asignacionId));
      if (!asignacion) throw new RecursoNoEncontrado('La asignación');
      const ciclo = await this.cicloAbierto(asignacion);
      const anterior = await consultas.obtener(entrada.asignacionId);
      const hoy = await reloj.hoy(operador);
      asignacion.anular({ fecha: hoy > anterior.fecha ? hoy : anterior.fecha, motivo: entrada.motivo });
      await repositorio.guardarAnulacion(asignacion);
      await this.revertir(operador, { ciclo, asignacion });
      await auditoria.registrar({
        recurso: 'cultivos.asignaciones',
        registroId: entrada.asignacionId,
        accion: 'anular',
        anterior,
        motivo: entrada.motivo.trim(),
      });
      return consultas.obtener(entrada.asignacionId);
    });
  }

  /** Lo asignado a la bolsa que ya se repartió no se anula sin anular primero el reparto. */
  private async exigirBolsaSinDeuda(asignacion: Asignacion): Promise<void> {
    if (!asignacion.aBolsa) return;
    const { bolsa } = this.dependencias;
    const { localidadId, fecha } = asignacion.instantanea();
    await bolsa.bloquear(localidadId);
    const primerDia = `${fecha.slice(0, 7)}-01`;
    if ((await bolsa.hayRepartosDesde(localidadId, primerDia)) || (await bolsa.saldoCentavos(localidadId, null)) < 0)
      throw new BolsaSinSaldo('Lo asignado a la bolsa ya se repartió: anule primero el reparto.');
  }

  private cicloAbierto(asignacion: Asignacion): Promise<Ciclo | null> {
    const { cicloId } = asignacion.instantanea();
    return cicloId === null ? Promise.resolve(null) : cicloAbiertoParaLabores(this.dependencias.ciclos, cicloId);
  }

  /** La fila contraria del auxiliar (si había ciclo) y el aviso a los demás módulos. */
  private async revertir(operador: Operador, entrada: { ciclo: Ciclo | null; asignacion: Asignacion }) {
    const { ciclo, asignacion } = entrada;
    await this.exigirBolsaSinDeuda(asignacion);
    const { id, empresaId, cicloId, localidadId, rubroId, montoCentavos, origen, anulacion } = asignacion.instantanea();
    const fecha = anulacion?.fecha as string;
    if (cicloId !== null) {
      const origenDelCosto = origen === 'renta_en_especie' ? 'renta_en_especie' : 'asignacion';
      await this.dependencias.auxiliar.agregar({
        ...{ empresaId: empresaId.valor, cicloId, localidadId, fecha, rubroId, parcelaId: null },
        ...{ origen: origenDelCosto, origenId: id.valor, montoCentavos: -montoCentavos, esReversa: true },
      });
    }
    await this.avisar(operador, { ciclo, asignacion, fecha });
  }

  private async avisar(operador: Operador, entrada: { ciclo: Ciclo | null; asignacion: Asignacion; fecha: string }) {
    const { ciclo, asignacion, fecha } = entrada;
    const empresaId = operador.empresaId;
    if (asignacion.instantanea().origen === 'renta_en_especie') {
      const datos = datosDeEventoDeRenta({ empresaId, ciclo, asignacion });
      await this.dependencias.publicadorDeEventos.publicar([new RentaEnEspecieAnulada({ ...datos, fecha })]);
      return;
    }
    const datos = datosDeEventoDeAsignacion({ empresaId, ciclo, asignacion });
    await publicarAnulacionDeAsignacion(this.dependencias, { ...datos, fecha });
  }
}
