import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import { planillaParaLeerDe } from '../../calculador-de-planilla.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaParaModificar, RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

export class VolverABorrador {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Devuelve una planilla calculada a borrador para agregar novedades o corregir algo: se borran sus recibos (el cálculo
   * los vuelve a crear), sus novedades quedan libres y sus totales en cero. Queda en la auditoría como `corregir` con la
   * planilla calculada como estaba.
   * @throws MontosSinPermiso, PlanillaNoCalculada o PlanillaFueraDeAlcance.
   */
  ejecutar(operador: Operador, datos: { planillaId: string; vista: VistaDeMontos }): Promise<PlanillaDto> {
    exigirMontos(datos.vista);
    const { unidadDeTrabajo, planillas, consultas, auditoria, recibos, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, datos.planillaId);
      planilla.exigirCalculada();
      await exigirAlcanceCompleto(aprobacion, datos.planillaId);
      const anterior = await consultas.obtener(datos.planillaId);
      await recibos.reemplazar(planillaParaLeerDe(planilla.instantanea()), { recibos: [], novedadIds: [] });
      planilla.volverABorrador();
      await planillas.guardar(planilla);
      await auditoria.registrar({
        recurso: RECURSO_DE_PLANILLAS,
        registroId: datos.planillaId,
        accion: 'corregir',
        anterior,
        motivo: 'Vuelta a borrador',
      });
      return proyectarMontosDePlanilla(await consultas.obtener(datos.planillaId), datos.vista);
    });
  }
}
