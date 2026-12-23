import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AlAprobarSinRepartir, JornadaPendiente } from '../../puertos/puertos-de-jornadas-al-aprobar.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaParaModificar } from './dependencias-de-planillas.js';

export interface JornadasDeLaPlanilla {
  alAprobar: AlAprobarSinRepartir;
  jornadas: JornadaPendiente[];
  /** Las de localidades que el usuario no ve: se cuentan y no se nombran. */
  fueraDeSuAlcance: number;
}

export class ConsultarJornadasDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /** @throws RecursoNoEncontrado si no ve la planilla. */
  ejecutar(operador: Operador, planillaId: string): Promise<JornadasDeLaPlanilla> {
    const { unidadDeTrabajo, planillas, jornadas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await planillaParaModificar(planillas, planillaId);
      const pendientes = await jornadas.pendientes(planillaId);
      const visibles = await jornadas.visibles(pendientes.map(({ jornadaId }) => jornadaId));
      const seVen = pendientes.filter(({ jornadaId }) => visibles.has(jornadaId));
      return {
        alAprobar: await jornadas.alAprobarSinRepartir(operador),
        jornadas: seVen,
        fueraDeSuAlcance: pendientes.length - seVen.length,
      };
    });
  }
}
