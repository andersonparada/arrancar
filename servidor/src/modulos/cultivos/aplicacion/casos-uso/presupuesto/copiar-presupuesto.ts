import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { RenglonDePresupuestoInvalido } from '../../../dominio/errores-de-ciclos.js';
import { desplazarMes, mesesEntre } from '../../../dominio/meses.js';
import { RenglonDePresupuesto, type ContextoDeRenglon } from '../../../dominio/renglon-de-presupuesto.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import type { RenglonDePresupuestoDto, SolicitudDeCopiaDePresupuesto } from '../../dto/presupuesto.dto.js';
import { cicloAbiertoParaPresupuesto, type DependenciasDePresupuesto } from './dependencias-de-presupuesto.js';

const inicioDe = (ciclo: CicloDto): string => ciclo.fechaDeSiembra ?? ciclo.fechaDeSiembraPlaneada;

export class CopiarPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuesto) {}

  /**
   * Suma al presupuesto del ciclo los renglones de otro ciclo (Prototype), con los meses desplazados por la diferencia
   * entre las fechas de siembra. No reemplaza lo que ya tenga.
   * @throws RecursoNoEncontrado si alguno de los dos ciclos no existe o el operador no lo ve.
   * @throws CicloNoAbierto si el ciclo destino está cerrado o anulado.
   * @throws RenglonDePresupuestoInvalido si se copia de sí mismo.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeCopiaDePresupuesto },
  ): Promise<RenglonDePresupuestoDto[]> {
    const { unidadDeTrabajo, ciclos, consultasDeCiclos, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { desdeCicloId } = entrada.solicitud;
      if (desdeCicloId === entrada.cicloId) throw new RenglonDePresupuestoInvalido('Elija otro ciclo para copiar.');
      const destino = await cicloAbiertoParaPresupuesto(ciclos, entrada.cicloId);
      const [origen, actual] = await Promise.all([
        consultasDeCiclos.obtener(desdeCicloId),
        consultasDeCiclos.obtener(entrada.cicloId),
      ]);
      const meses = mesesEntre(inicioDe(origen), inicioDe(actual));
      const contexto = {
        empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
        cicloId: entrada.cicloId,
        localidadId: destino.instantanea().localidadId,
      };
      const copias = await this.copiasDesplazadas(desdeCicloId, { contexto, meses });
      await repositorio.agregar(copias);
      return consultas.listar(entrada.cicloId);
    });
  }
  private async copiasDesplazadas(
    desdeCicloId: string,
    { contexto, meses }: { contexto: ContextoDeRenglon; meses: number },
  ): Promise<RenglonDePresupuesto[]> {
    const renglones = await this.dependencias.repositorio.deCiclo(desdeCicloId);
    return renglones.map((renglon) => {
      const { id, empresaId, cicloId, localidadId, montoCentavos, mes, ...datos } = renglon.instantanea();
      return RenglonDePresupuesto.crear(contexto, {
        ...datos,
        mes: desplazarMes(mes, meses),
        monto: deCentavos(montoCentavos),
      });
    });
  }
}
