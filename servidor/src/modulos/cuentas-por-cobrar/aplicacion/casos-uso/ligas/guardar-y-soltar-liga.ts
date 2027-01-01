import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FacturaDelDiaPreparada } from '../../../../core/contratos/cuentas-por-cobrar-factura-del-dia.contratos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeLigas } from '../../puertos/puertos-de-ligas.js';

const RECURSO = 'cuentas-por-cobrar.regularizaciones';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  ligas: RepositorioDeLigas;
  auditoria: Auditoria;
}

interface LigaPorGuardar {
  documentoId: string;
  ventaIds: string[];
  fecha: string;
  /** La factura y su total quedan en la auditoría. */
  factura: string;
  totalCentavos: number;
  delDia?: (FacturaDelDiaPreparada & { diferenciaCentavos: number }) | null;
}

/** Deja la regularización de las ventas ligadas, con su rastro, en la transacción del registro de la factura. */
export class GuardarLiga extends CasoDeUsoConFuncion<LigaPorGuardar, Record<string, never>> {
  readonly requisito = exento('Anota que una venta ya tiene factura; no mueve caja, crédito ni cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, datos: LigaPorGuardar): Promise<Record<string, never>> {
    const { ligas, auditoria } = this.dependencias;
    const { documentoId, fecha, delDia } = datos;
    const ids = [...new Set(datos.ventaIds)];
    const id = delDia
      ? await ligas.guardarDelDia(documentoId, ids, { fecha, motivo: delDia.motivo })
      : await ligas.guardar(documentoId, ids, fecha);
    await auditoria.registrar({ recurso: RECURSO, registroId: id, accion: 'confirmar', anterior: datos });
    return {};
  }
}

interface LigaPorSoltar {
  documentoId: string;
  motivo: string;
}

/** Al anular la factura, las ventas vuelven a quedar sin factura. Sin liga, no hace nada. */
export class SoltarLiga extends CasoDeUsoConFuncion<LigaPorSoltar, void> {
  readonly requisito = exento('Deshacer una liga siempre se puede, también con la cartera apagada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, { documentoId, motivo }: LigaPorSoltar): Promise<void> {
    const { ligas, auditoria } = this.dependencias;
    const suelta = await ligas.soltar(documentoId, motivo.trim() || 'Factura anulada en el Libro de ventas');
    if (!suelta) return;
    const { id: registroId, anterior } = suelta;
    await auditoria.registrar({ recurso: RECURSO, registroId, accion: 'anular', anterior, motivo });
  }
}
