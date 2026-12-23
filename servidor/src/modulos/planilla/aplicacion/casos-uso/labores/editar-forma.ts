import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeForma } from '../../../dominio/datos-de-labor.js';
import { FormaDeLaborConPrecios, FormaDeLaborEnUso } from '../../../dominio/errores-de-labor.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { LaborDto, SolicitudDeForma, VistaDeLabores } from '../../dto/labor.dto.js';
import { datosDeLaForma } from './datos-de-la-forma.js';
import {
  formaExistente,
  laborExistente,
  laborVisible,
  RECURSO_DE_LABORES,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';

interface CambioDeForma {
  laborId: string;
  formaId: string;
  solicitud: SolicitudDeForma;
  vista: VistaDeLabores;
}

export class EditarForma {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * Lo que cambia cómo se paga no se edita si la forma ya se usó (se inactiva y se crea otra), ni lo que cambia el
   * sentido del precio si ya tiene precios. La auditoría guarda la labor como estaba.
   * @throws RecursoNoEncontrado, FormaDeLaborInvalida, FormaDeLaborEnUso o FormaDeLaborConPrecios.
   */
  ejecutar(operador: Operador, { laborId, formaId, solicitud, vista }: CambioDeForma): Promise<LaborDto> {
    const { unidadDeTrabajo, labores, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labor = await laborExistente(this.dependencias, laborId);
      const forma = await formaExistente(this.dependencias, { laborId, formaId });
      const anterior = await consultas.obtener(laborId);
      const actual = forma.instantanea();
      const datos = await datosDeLaForma(this.dependencias, operador, { solicitud, actual });
      await this.exigirEditable(forma, datos);
      forma.cambiarDatos(datos);
      if (datos.predeterminada) await labores.quitarPredeterminada(labor.id);
      await labores.guardarForma(forma);
      await auditoria.registrar({ recurso: RECURSO_DE_LABORES, registroId: laborId, accion: 'corregir', anterior });
      return laborVisible(this.dependencias, operador, { laborId, vista });
    });
  }

  private async exigirEditable(forma: FormaDeLabor, datos: DatosDeForma): Promise<void> {
    const { uso, precios } = this.dependencias;
    if (!forma.cambiaComoSePaga(datos)) return;
    if (await uso.formaEnUso(forma.id.valor)) throw new FormaDeLaborEnUso();
    if (!forma.cambiaElSentidoDelPrecio(datos)) return;
    if ((await precios.vigentes([forma.id.valor])).length > 0) throw new FormaDeLaborConPrecios();
  }
}
