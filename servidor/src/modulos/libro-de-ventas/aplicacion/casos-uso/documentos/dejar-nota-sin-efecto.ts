import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { NotaRechazadaSinEfecto } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { NotaDeVentaRechazadaSinEfecto } from '../../../dominio/eventos.js';
import { avisoDePeriodoDeclarado } from '../../errores.js';
import type { DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import type {
  ControlDePeriodosParaVentas,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { RetencionesDeLasBajas } from '../retenciones/retenciones-de-las-bajas.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosDeVenta;
  control: ControlDePeriodosParaVentas;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  retencionesDeLasBajas: Pick<RetencionesDeLasBajas, 'reajustarSiEsNotaDeCredito'>;
}

const eventoDe = (operador: Operador, ficha: DocumentoDeVentaFichaDto) =>
  new NotaDeVentaRechazadaSinEfecto({
    ...{ documentoId: ficha.id, empresaId: operador.empresaId, clienteId: ficha.clienteId },
    ...{ fechaEmision: ficha.fechaEmision, totalCentavos: aCentavos(ficha.total) },
    lineas: ficha.lineas.map((linea) => ({
      conceptoDeIngresoId: linea.conceptoDeIngresoId,
      claseFiscal: linea.claseFiscal,
      baseCentavos: aCentavos(linea.base),
      ivaCentavos: aCentavos(linea.iva),
    })),
  });

/**
 * Orden `libro-de-ventas.dejar_nota_sin_efecto`: la nota de crédito o de abono que la SAT rechazó deja de rebajar el
 * IVA. No avisa a la cartera: lo que se le rebajó al cliente sigue rebajado hasta que alguien decida otra cosa.
 */
export class DejarNotaSinEfecto {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado. Repetirla no hace nada. */
  ejecutar(operador: Operador, datos: NotaRechazadaSinEfecto): Promise<{ hecho: boolean; avisos: string[] }> {
    const { unidadDeTrabajo, repositorio, control } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await repositorio.buscar(datos.documentoId, true);
      if (!guardado) throw new RecursoNoEncontrado('El documento');
      if (guardado.hechos.anulado) return { hecho: true, avisos: [] };
      const { periodo } = guardado.ficha;
      const { declarado } = await control.estadoDe(periodo, true);
      const avisos = declarado ? [avisoDePeriodoDeclarado(periodo)] : [];
      if (declarado && !datos.motivoDelMesDeclarado) return { hecho: false, avisos };
      const deRetenciones = await this.anular(operador, guardado.ficha, datos);
      return { hecho: true, avisos: [...avisos, ...deRetenciones] };
    });
  }

  /** @returns los avisos de las retenciones de la factura, que vuelven a contar sin la rebaja. */
  private async anular(operador: Operador, ficha: DocumentoDeVentaFichaDto, datos: NotaRechazadaSinEfecto) {
    const { repositorio, auditoria, publicadorEventos, reloj } = this.dependencias;
    const motivo = (datos.motivoDelMesDeclarado ?? datos.motivo).slice(0, 300);
    await repositorio.anular(ficha.id, {
      ...{ anuladoPor: operador.usuarioId, motivo, causa: 'rechazada_por_la_sat' },
      fecha: await reloj.hoy(operador),
    });
    await auditoria.registrar({
      ...{ recurso: 'libro-de-ventas.documentos', registroId: ficha.id, accion: 'anular' },
      ...{ motivo, anterior: ficha },
    });
    await publicadorEventos.publicar([eventoDe(operador, ficha)]);
    return this.dependencias.retencionesDeLasBajas.reajustarSiEsNotaDeCredito(ficha);
  }
}
