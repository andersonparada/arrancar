import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { DependenciasDeEntregas } from './dependencias-de-entregas.js';

export interface AnticipoDelRetiroDto {
  descuentoId: string;
  trabajadorId: string;
  trabajador: string;
  /** `null` sin ver montos. */
  monto: string | null;
  entregadoEn: string | null;
  constancia: string | null;
}

/** Los anticipos asignados o entregados de un retiro que la persona alcanza a ver. */
export class ListarAnticiposDelRetiro {
  constructor(private readonly dependencias: DependenciasDeEntregas) {}

  ejecutar(operador: Operador, datos: { retiroId: string; vista: VistaDeMontos }): Promise<AnticipoDelRetiroDto[]> {
    const { entregas, consultasDeDescuentos, unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lista: AnticipoDelRetiroDto[] = [];
      for (const entrega of await entregas.delRetiro(datos.retiroId)) {
        const { trabajadorId } = await consultasDeDescuentos.obtener(entrega.descuentoId);
        lista.push({
          descuentoId: entrega.descuentoId,
          trabajadorId,
          trabajador: (await consultasDeDescuentos.nombreDelTrabajador(trabajadorId)) ?? '',
          monto: datos.vista.verMontos ? deCentavos(entrega.montoCentavos) : null,
          entregadoEn: entrega.entregadoEn?.toISOString() ?? null,
          constancia: entrega.constancia,
        });
      }
      return lista;
    });
  }
}
