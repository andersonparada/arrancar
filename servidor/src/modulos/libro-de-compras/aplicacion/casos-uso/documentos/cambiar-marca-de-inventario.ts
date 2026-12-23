import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { CausaDeDescarteDeCompra } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import { DatoInvalido } from '../../../../core/compartido/dominio/errores.js';
import { fechaDeEfectoDe } from '../../../dominio/datos-del-evento-de-registro.js';
import { MarcaDeInventarioCambiada } from '../../../dominio/eventos.js';
import { exigirMarcaCambiable, type LineaParaMarcar } from '../../../dominio/marca-de-inventario.js';
import type { DatosDeLaEmpresaParaDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { AvisosDeMarca, MarcasDeInventario } from '../../puertos/puertos-de-marca-de-inventario.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  marcas: MarcasDeInventario;
  avisos: AvisosDeMarca;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  empresa: Pick<DatosDeLaEmpresaParaDocumentos, 'fechaDeInicio'>;
}

export interface CambioDeMarca {
  lineaId: string;
  documentoId: string;
  esInventario: boolean;
  motivo: string;
  /** La del descarte; al devolver, la del descarte que se deshace. */
  causaDelDescarte?: CausaDeDescarteDeCompra | null;
}

/** Falta el motivo del cambio de la marca. */
export class MotivoDeMarcaFaltante extends DatoInvalido {
  readonly codigo = 'motivo_de_marca_faltante';

  constructor() {
    super('Escriba el motivo del cambio de la marca de inventario.');
  }
}

/**
 * Atiende la orden `libro-de-compras.cambiar_marca_de_inventario` (V-8): Inventarios quita la marca al descartar una
 * línea de su bandeja y la vuelve a poner al devolverla. Corre en la transacción de quien manda. Se permite con el
 * período cerrado: ni el libro, ni el SAT-2237, ni el flujo de efectivo miran `es_inventario`.
 */
export class CambiarMarcaDeInventario {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Sin cambio real (la línea ya tiene esa marca) no hace nada ni audita; si cambia, audita `corregir` con la línea
   * como estaba y el motivo. Publica el cambio si el costo entra o sale del puente, o si la línea ya está en los saldos
   * iniciales aunque no estuviera en él (registrada con Inventarios apagado, su costo fue al gasto).
   * @throws RecursoNoEncontrado si la línea no es de ese documento o de la empresa.
   * @throws DocumentoYaAnulado, InventarioNoEsBien, LineaConDosDestinosDelCosto según `exigirMarcaCambiable`.
   * @throws MotivoDeMarcaFaltante si falta el motivo.
   * @throws lo que lance un módulo que ya costeó la línea (Cultivos con asignaciones vigentes) al ponerle la marca.
   */
  async ejecutar(operador: Operador, cambio: CambioDeMarca): Promise<void> {
    const { unidadDeTrabajo, marcas, avisos } = this.dependencias;
    const motivo = cambio.motivo.trim();
    if (!motivo) throw new MotivoDeMarcaFaltante();
    const { lineaId, documentoId, esInventario, causaDelDescarte = null } = cambio;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const linea = await marcas.buscar(lineaId, documentoId);
      if (!linea) throw new RecursoNoEncontrado('La línea del documento');
      exigirMarcaCambiable(linea, esInventario);
      if (linea.esInventario === esInventario) return;
      if (esInventario) await avisos.avisarPorMarcar(operador, { lineaId, documentoId });
      // La orden solo la manda Inventarios, así que al ponerla el costo va al puente.
      await marcas.cambiar(lineaId, { esInventario, enPuenteDeInventario: esInventario });
      await this.auditar(linea, motivo);
      if (linea.enPuenteDeInventario !== esInventario || causaDelDescarte === 'saldos_iniciales')
        await this.publicar(operador, linea, { haciaElPuente: esInventario, causaDelDescarte });
    });
  }

  private auditar(linea: LineaParaMarcar, motivo: string): Promise<void> {
    const { lineaId, documentoId, numero, esInventario, enPuenteDeInventario } = linea;
    return this.dependencias.auditoria.registrar({
      recurso: 'libro-de-compras.documentos',
      registroId: documentoId,
      accion: 'corregir',
      anterior: { lineaId, numeroDeLinea: numero, esInventario, enPuenteDeInventario },
      motivo,
    });
  }

  private async publicar(
    operador: Operador,
    linea: LineaParaMarcar,
    cambio: { haciaElPuente: boolean; causaDelDescarte: CausaDeDescarteDeCompra | null },
  ): Promise<void> {
    const { publicadorEventos } = this.dependencias;
    const { documentoId, lineaId, conceptoId, esNotaDeCredito, costoCentavos, ivaNoAcreditableCentavos } = linea;
    const { emisionDeLaFacturaAfectada = null, documentoAfectadoId = null } = linea;
    await publicadorEventos.publicar([
      new MarcaDeInventarioCambiada({
        empresaId: operador.empresaId,
        documentoId,
        lineaId,
        conceptoId,
        esNotaDeCredito,
        ...cambio,
        estabaEnElPuente: linea.enPuenteDeInventario,
        costoCentavos,
        ivaNoAcreditableCentavos,
        emisionDeLaFacturaAfectada,
        documentoAfectadoId,
        fecha: await this.fechaDeEfecto(operador),
      }),
    ]);
  }

  /** Hoy, o el inicio de la empresa si aún no llega: la misma fecha con que la compra anterior tiene su partida. */
  private async fechaDeEfecto(operador: Operador): Promise<string> {
    const { reloj, empresa } = this.dependencias;
    return fechaDeEfectoDe(await reloj.hoy(operador), await empresa.fechaDeInicio(operador));
  }
}
