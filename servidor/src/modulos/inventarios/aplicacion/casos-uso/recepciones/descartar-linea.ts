import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeDescarteDeCompra } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import { avisosDelDescarte } from '../../../dominio/avisos-de-descarte.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { motivoDeDescarteValido } from '../../../dominio/descarte.js';
import { LineaConRecepciones, LineaDescartada, LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { LineaConRestos } from '../../../dominio/errores-de-restos.js';
import { esNotaDeCredito, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { DescarteDto } from '../../dto/por-recibir.dto.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';
import { causaQueQueda, entornoDeSaldosIniciales } from './entorno-del-descarte.js';

interface DescartePedido {
  lineaId: string;
  motivo: string;
  causa?: CausaDeDescarteDeCompra | null;
}

/** La línea tal como queda en la auditoría: de qué documento es, qué número y cuánto costó. */
export const lineaParaAuditoria = (linea: LineaDeCompra) => ({
  lineaId: linea.lineaId,
  documento: linea.documento,
  numeroDeLinea: linea.numeroDeLinea,
  costo: deCentavosEnteros(linea.costoCentavos),
});

/** Solo se descarta una línea que está en la bandeja: de un documento vigente, sin recepciones y sin descarte. */
function exigirDescartable(linea: LineaDeCompra): void {
  if (!linea.documentoVigente) throw new LineaNoRecibible('El documento de la línea está anulado en el libro.');
  if (linea.descartada) throw new LineaDescartada();
  if (linea.aplicadoCentavos !== 0n) throw new LineaConRecepciones();
  if (linea.restoCentavos) throw new LineaConRestos();
  if (!linea.esInventario && !esNotaDeCredito(linea))
    throw new LineaNoRecibible('La línea no está marcada como inventario en el libro.');
}

interface DescarteResuelto {
  linea: LineaDeCompra;
  motivo: string;
  causa: CausaDeDescarteDeCompra | null;
}

export class DescartarLinea {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * Aparta una línea de la bandeja con su motivo y lo deja en la auditoría (`descartar`). Si la línea estaba marcada
   * como inventario, en la misma transacción manda al libro quitarle la marca (V-8, P-2 a) con la causa: un error del
   * libro (documento anulado, línea que ya es activo fijo) deshace todo. Una nota de crédito sin marca se descarta sin
   * tocar el libro. Toma el candado de la línea.
   * @throws LineaNoRecibible si la línea no existe, su documento está anulado o no es de la bandeja.
   * @throws LineaDescartada si ya está descartada.
   * @throws LineaConRecepciones si tiene recepciones, devoluciones o rebajas vigentes (se anulan antes).
   * @throws MotivoDeDescarteInvalido si falta el motivo.
   * @throws CausaDeDescarteObligatoria o CausaDeDescarteNoAplica según la línea y la fecha de inicio de la empresa.
   */
  async ejecutar(operador: Operador, { lineaId, motivo, causa }: DescartePedido): Promise<DescarteDto> {
    const { unidadDeTrabajo, lineas } = this.dependencias;
    const limpio = motivoDeDescarteValido(motivo);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await lineas.bloquear([lineaId]);
      const [linea] = await lineas.buscar([lineaId]);
      if (!linea) throw new LineaNoRecibible();
      exigirDescartable(linea);
      const queda = await causaQueQueda(this.dependencias, operador, { linea, pedida: causa ?? null });
      await this.descartar(operador, { linea, motivo: limpio, causa: queda });
      const saldosIniciales = await entornoDeSaldosIniciales(this.dependencias, operador, { linea, causa: queda });
      const avisos = avisosDelDescarte({ linea, quitoLaMarca: linea.esInventario, saldosIniciales });
      return { lineaId, causa: queda, avisos };
    });
  }

  /** Quita la marca en el libro si la tenía, guarda el descarte y lo audita. */
  private async descartar(operador: Operador, datos: DescarteResuelto): Promise<void> {
    const { marcas, auditoria } = this.dependencias;
    const { linea, motivo, causa } = datos;
    const { lineaId, documentoId, esInventario } = linea;
    if (esInventario)
      await marcas.cambiar(operador, {
        lineaId,
        documentoId,
        esInventario: false,
        motivo,
        causaDelDescarte: causa,
      });
    await this.guardar(operador, datos);
    await auditoria.registrar({
      recurso: 'inventarios.recepciones',
      registroId: lineaId,
      accion: 'descartar',
      anterior: { ...lineaParaAuditoria(linea), causa },
      motivo,
    });
  }

  private async guardar(operador: Operador, { linea, motivo, causa }: DescarteResuelto): Promise<void> {
    const { descartes, reloj } = this.dependencias;
    const { lineaId, documentoId, esInventario: quitoLaMarca, enPuente = false } = linea;
    await descartes.agregar({
      empresaId: operador.empresaId,
      lineaId,
      documentoId,
      motivo,
      causa,
      quitoLaMarca,
      fecha: await reloj.hoy(operador),
      estabaEnElPuente: enPuente,
    });
  }
}
