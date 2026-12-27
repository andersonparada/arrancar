import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeLaDevolucion } from '../../../dominio/avisos-de-descarte.js';
import {
  CompraAnuladaNoSeDevuelve,
  DescarteNoVigente,
  LineaNoRecibible,
} from '../../../dominio/errores-de-recepcion.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { DevolucionALaBandejaDto } from '../../dto/por-recibir.dto.js';
import type { DescarteDeLinea } from '../../puertos/repositorio-de-descartes.js';
import { exigirSinNotasAlSaldo } from './exigir-sin-notas-al-saldo.js';
import { lineaParaAuditoria } from './descartar-linea.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

interface Devuelta {
  linea: LineaDeCompra;
  descarte: DescarteDeLinea;
}

export class DevolverLineaALaBandeja {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * Devuelve a la bandeja una línea descartada: el descarte queda como historia (con quien lo devolvió) y la acción en
   * la auditoría (`devolver`) con la línea y el motivo del descarte. Si el descarte le había quitado la marca de
   * inventario en el libro, en la misma transacción se la vuelve a poner (V-8); si el libro lo rechaza (documento
   * anulado, línea que mientras tanto se marcó como activo fijo), todo se deshace. La causa del descarte va con la orden:
   * de ella dependen las cuentas que se mueven. Devuelve los avisos, que no impiden nada.
   * @throws NotaAplicadaAlSaldoInicial si una nota de la factura está aplicada al saldo inicial.
   * @throws DescarteNoVigente si la línea no está descartada y CompraAnuladaNoSeDevuelve si su documento está anulado.
   */
  ejecutar(operador: Operador, lineaId: string): Promise<DevolucionALaBandejaDto> {
    const { unidadDeTrabajo, lineas, descartes, reloj, notas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await lineas.bloquear([lineaId]);
      const descarte = await descartes.vigente(lineaId);
      const [linea] = await lineas.buscar([lineaId]);
      if (!descarte) throw new DescarteNoVigente();
      if (!linea) throw new LineaNoRecibible();
      if (!linea.documentoVigente) throw new CompraAnuladaNoSeDevuelve();
      await exigirSinNotasAlSaldo(this.dependencias, { causa: descarte.causa, facturaId: linea.documentoId });
      await this.ponerLaMarca(operador, { linea, descarte });
      const fecha = await reloj.hoy(operador);
      await descartes.devolver(descarte.id, { usuarioId: operador.usuarioId, ahora: new Date(), fecha });
      await this.auditar(linea, descarte);
      const deLaFactura = await notas.de(linea.documentoId);
      return { lineaId, avisos: avisosDeLaDevolucion({ linea, causa: descarte.causa, notas: deLaFactura }) };
    });
  }

  private async ponerLaMarca(operador: Operador, { linea, descarte }: Devuelta): Promise<void> {
    if (!descarte.quitoLaMarca) return;
    const { lineaId, documentoId } = linea;
    const motivo = 'Devuelta a la bandeja «Por recibir» de Inventarios';
    const orden = { lineaId, documentoId, esInventario: true, motivo, causaDelDescarte: descarte.causa };
    await this.dependencias.marcas.cambiar(operador, orden);
  }

  private auditar(linea: LineaDeCompra, { motivo, causa }: DescarteDeLinea): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'inventarios.recepciones',
      registroId: linea.lineaId,
      accion: 'devolver',
      anterior: { ...lineaParaAuditoria(linea), motivoDelDescarte: motivo, causaDelDescarte: causa },
    });
  }
}
