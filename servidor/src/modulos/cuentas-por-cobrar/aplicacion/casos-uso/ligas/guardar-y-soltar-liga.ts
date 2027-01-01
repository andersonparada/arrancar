import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDeLigas } from '../../puertos/puertos-de-ligas.js';

const RECURSO = 'cuentas-por-cobrar.regularizaciones';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  ligas: RepositorioDeLigas;
  auditoria: Auditoria;
}

/** Deja la regularización de las ventas ligadas, con su rastro, en la transacción del registro de la factura. */
export class GuardarLiga {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, datos: { documentoId: string; ventaIds: string[]; fecha: string }) {
    const { unidadDeTrabajo, ligas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const id = await ligas.guardar(datos.documentoId, [...new Set(datos.ventaIds)], datos.fecha);
      await auditoria.registrar({ recurso: RECURSO, registroId: id, accion: 'confirmar', anterior: datos });
      return {};
    });
  }
}

/** Al anular la factura, las ventas vuelven a quedar sin factura. Sin liga, no hace nada. */
export class SoltarLiga {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { documentoId, motivo }: { documentoId: string; motivo: string }): Promise<void> {
    const { unidadDeTrabajo, ligas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const suelta = await ligas.soltar(documentoId, motivo.trim() || 'Factura anulada en el Libro de ventas');
      if (!suelta) return;
      await auditoria.registrar({
        recurso: RECURSO,
        registroId: suelta.id,
        accion: 'anular',
        anterior: suelta.anterior,
        motivo,
      });
    });
  }
}
