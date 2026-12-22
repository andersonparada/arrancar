import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CondicionConRecibos, RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import type { Condicion } from '../../../dominio/condicion.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  condicionExistente,
  fichaDe,
  RECURSO_DE_CONDICIONES,
  trabajadorDeLaCondicion,
  type DependenciasDeTrabajadores,
} from '../trabajadores/dependencias-de-trabajadores.js';
import { ubicarNovedadesDeDescuentos } from '../trabajadores/novedades-de-descuentos-de-la-persona.js';

export class EliminarCondicion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Elimina la última condición de la relación si no tiene recibos y reabre la anterior (vuelve a regir). La única
   * condición de una relación no se elimina: se corrige. Queda en la auditoría permanente con la condición completa.
   * @throws CondicionConRecibos si ya tiene recibos.
   * @throws RelacionEnOtroEstado si es la única condición o si hay otra posterior.
   */
  ejecutar(
    operador: Operador,
    { condicionId, vista }: { condicionId: string; vista: VistaDelTrabajador },
  ): Promise<FichaDeTrabajador> {
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const condicion = await condicionExistente(dependencias.condiciones, condicionId);
      const anterior = await this.exigirEliminable(condicion, condicionId);
      const trabajador = await trabajadorDeLaCondicion(dependencias, condicion);
      const registro = await dependencias.consultas.condicion(condicionId);
      await dependencias.condiciones.eliminar(condicion);
      await this.reabrirAnterior(operador, { trabajador, eliminada: condicion, anterior });
      await dependencias.auditoria.registrar({
        recurso: RECURSO_DE_CONDICIONES,
        registroId: condicionId,
        accion: 'eliminar',
        anterior: registro,
      });
      return fichaDe(dependencias, operador, { trabajadorId: trabajador.id.valor, vista });
    });
  }

  /** Sin recibos, la última de la relación y no la única; devuelve la anterior, que vuelve a regir. */
  private async exigirEliminable(condicion: Condicion, condicionId: string): Promise<Condicion> {
    const { uso, condiciones } = this.dependencias;
    if (await uso.condicionConRecibos(condicionId)) throw new CondicionConRecibos();
    if (await condiciones.haySiguienteA(condicion)) {
      throw new RelacionEnOtroEstado('Solo se elimina la última condición de la relación.');
    }
    const anterior = await condiciones.anteriorA(condicion);
    if (!anterior) {
      throw new RelacionEnOtroEstado('Es la única condición de la relación: corríjala en lugar de eliminarla.');
    }
    return anterior;
  }

  /**
   * La anterior vuelve a regir hasta el fin de la relación de la condición (si ya terminó). El alcance de la ficha solo
   * cambia si esa relación es la última de la persona: en una relación vieja rige la condición de la vigente.
   */
  private async reabrirAnterior(
    operador: Operador,
    { trabajador, eliminada, anterior }: { trabajador: Trabajador; eliminada: Condicion; anterior: Condicion },
  ): Promise<void> {
    const { condiciones, relaciones, trabajadores } = this.dependencias;
    const relacionId = eliminada.instantanea().relacionId;
    const relacion = await relaciones.buscar(Identificador.desde(relacionId));
    anterior.fijarVigenteHasta(relacion?.instantanea().fechaDeFin ?? null);
    await condiciones.guardarVigencia(anterior);
    const ultima = await relaciones.ultimaDe(trabajador.id.valor);
    if (ultima?.id.valor !== relacionId) return;
    const { localidadId, grupoDePagoId } = anterior.instantanea();
    trabajador.ubicar({ localidadId, grupoDePagoId });
    await trabajadores.guardar(trabajador);
    await relaciones.ubicarTodasDe(trabajador.id.valor, { localidadId, grupoDePagoId });
    await ubicarNovedadesDeDescuentos(this.dependencias, operador, trabajador.id.valor);
  }
}
