import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AlAprobarSinRepartir, JornadaPendiente } from '../../puertos/puertos-de-jornadas-al-aprobar.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaExistente } from './dependencias-de-planillas.js';

export interface JornadasDeLaPlanilla {
  alAprobar: AlAprobarSinRepartir;
  /** `seVe` es falso en las de otra localidad, que solo recibe quien aprueba (para decidir sabiendo). */
  jornadas: Array<JornadaPendiente & { seVe: boolean }>;
  /** Las de localidades que el usuario no ve y no se le nombran. */
  fueraDeSuAlcance: number;
}

export class ConsultarJornadasDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Solo consulta: no bloquea la planilla. Quien puede aprobar recibe cuadrilla, fecha y personas de todas; quien solo ve
   * planillas, las de su alcance y cuántas más hay.
   * @throws RecursoNoEncontrado si no ve la planilla.
   */
  ejecutar(operador: Operador, planillaId: string, puedeAprobar: boolean): Promise<JornadasDeLaPlanilla> {
    const { unidadDeTrabajo, planillas, jornadas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await planillaExistente(planillas, planillaId);
      const pendientes = await jornadas.pendientes(planillaId);
      const visibles = await jornadas.visibles(pendientes.map(({ jornadaId }) => jornadaId));
      const todas = pendientes.map((j) => ({ ...j, seVe: visibles.has(j.jornadaId) }));
      const nombradas = todas.filter((j) => puedeAprobar || j.seVe);
      return {
        alAprobar: await jornadas.alAprobarSinRepartir(operador),
        jornadas: nombradas,
        fueraDeSuAlcance: todas.length - nombradas.length,
      };
    });
  }
}
