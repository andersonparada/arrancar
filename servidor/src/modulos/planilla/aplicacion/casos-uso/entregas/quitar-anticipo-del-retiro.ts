import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { AnticipoSinEntregaPendiente } from '../descuentos/errores-de-anticipos.js';
import { exigirMontosParaPagar } from '../pagos/dependencias-de-pagos.js';
import {
  fijarDesglose,
  retiroYAnticipoParaModificar,
  type AnticipoDelRetiro,
  type DependenciasDeEntregas,
} from './dependencias-de-entregas.js';

/** Quita del retiro un anticipo que aún no se entregó: la entrega queda sin vigencia y el monto vuelve al retiro. */
export class QuitarAnticipoDelRetiro {
  constructor(private readonly dependencias: DependenciasDeEntregas) {}

  /** @throws MontosSinPermiso, RetiroNoAbierto o AnticipoSinEntregaPendiente. */
  ejecutar(operador: Operador, datos: AnticipoDelRetiro & { vista: VistaDeMontos }): Promise<void> {
    exigirMontosParaPagar(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { retiro, antes } = await retiroYAnticipoParaModificar(this.dependencias, datos);
      const { entregas, auditoria } = this.dependencias;
      const entrega = await entregas.vigenteDe(antes.id);
      if (entrega?.retiroId !== retiro.id || entrega.entregadoEn !== null) throw new AnticipoSinEntregaPendiente();
      await entregas.quitar(entrega.id);
      await fijarDesglose(this.dependencias, operador, retiro);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: antes.id,
        accion: 'quitar',
        anterior: { ...antes, retiroId: retiro.id },
      });
    });
  }
}
