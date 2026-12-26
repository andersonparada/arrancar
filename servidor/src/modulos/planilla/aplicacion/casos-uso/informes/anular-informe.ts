import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InformeInvalido } from '../../../dominio/embargos/errores-de-informe.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { exigirVerEmbargos, informeVigente, type DependenciasDeInformes } from './dependencias-de-informes.js';

type Datos = { informeId: string; motivo: string; vista: VistaDeDescuentos };

export class AnularInforme {
  constructor(private readonly dependencias: DependenciasDeInformes) {}

  /**
   * Anula una constancia registrada por error; no se borra. Lo que cubría vuelve a quedar por informar.
   * @throws EmbargosSinPermiso, InformeInvalido, RecursoNoEncontrado o InformeYaAnulado.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<void> {
    exigirVerEmbargos(datos.vista);
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new InformeInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { informes, auditoria, reloj } = this.dependencias;
      const antes = await informeVigente(informes, datos.informeId);
      await informes.anular(antes.id, { fecha: await reloj.hoy(operador), motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: antes.descuentoId,
        accion: 'anular',
        anterior: { informe: antes },
        motivo,
      });
    });
  }
}
