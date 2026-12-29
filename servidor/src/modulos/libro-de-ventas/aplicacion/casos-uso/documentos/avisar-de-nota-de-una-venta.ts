import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { NotaDeUnaVenta } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { avisosDeLaNota } from '../../../dominio/reglas-de-notas.js';
import type {
  HistorialFiscalParaVentas,
  LectorDeConfiguracionDeVentas,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';

const TIPOS_DE_LA_NOTA = { NCRE: 'nota_de_credito', NABN: 'nota_de_abono', NDEB: 'nota_de_debito' } as const;

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  repositorio: Pick<RepositorioDeDocumentosDeVenta, 'buscar'>;
  historial: Pick<HistorialFiscalParaVentas, 'regimenEn'>;
  configuracion: LectorDeConfiguracionDeVentas;
}

export interface NotaPorAvisar {
  documentoId: string;
  tipoDte: NotaDeUnaVenta['tipoDte'];
  fechaEmision: string;
}

/**
 * Atiende `libro-de-ventas.avisar_de_nota_de_una_venta`: los mismos avisos que daría al anotarla (plazo de la rebaja y
 * nota de abono), para verlos antes de pedirla al certificador, que después ya no se puede deshacer. No cambia nada.
 */
export class AvisarDeNotaDeUnaVenta {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si la factura no está en el libro. */
  async ejecutar(operador: Operador, nota: NotaPorAvisar): Promise<{ avisos: string[] }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { repositorio, historial, configuracion } = this.dependencias;
      const factura = await repositorio.buscar(nota.documentoId, false);
      if (!factura) throw new RecursoNoEncontrado('El documento');
      const { mesesDeAvisoDeLaNota } = await configuracion.paraEmpresa(operador);
      const regimen = await historial.regimenEn(operador.empresaId, primerDiaDelMes(nota.fechaEmision), false);
      const tipo = TIPOS_DE_LA_NOTA[nota.tipoDte];
      const avisos = avisosDeLaNota({ tipo, fechaEmision: nota.fechaEmision }, factura.ficha.fechaEmision, {
        mesesDeAviso: mesesDeAvisoDeLaNota,
        esPequenoContribuyente: regimen?.regimenIva.startsWith('pequeno_contribuyente') ?? false,
      });
      return { avisos };
    });
  }
}
