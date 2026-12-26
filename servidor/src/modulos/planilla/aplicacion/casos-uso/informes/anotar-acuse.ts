import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { acuseValido } from '../../../dominio/embargos/informe.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { InformeDto } from '../../dto/informe.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import {
  aInformeDto,
  exigirVerEmbargos,
  informeVigente,
  type DependenciasDeInformes,
} from './dependencias-de-informes.js';

type Datos = { informeId: string; acuse: string; vista: VistaDeDescuentos };

export class AnotarAcuse {
  constructor(private readonly dependencias: DependenciasDeInformes) {}

  /**
   * El acuse suele llegar después del informe. Queda en la auditoría cómo estaba.
   * @throws EmbargosSinPermiso, RecursoNoEncontrado, InformeYaAnulado o InformeInvalido.
   */
  ejecutar(operador: Operador, { informeId, acuse, vista }: Datos): Promise<InformeDto> {
    exigirVerEmbargos(vista);
    const escrito = acuseValido(acuse);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { informes, auditoria } = this.dependencias;
      const antes = await informeVigente(informes, informeId);
      await informes.anotarAcuse(informeId, escrito);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: antes.descuentoId,
        accion: 'corregir',
        anterior: { informe: antes },
      });
      return aInformeDto({ ...antes, acuse: escrito });
    });
  }
}
