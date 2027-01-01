import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisosEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { apartadaDespuesDeLaFactura, recibidaDespuesDeLaFactura } from '../../../dominio/errores-de-respaldo.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

type Datos = AvisosEntreModulos['libro-de-compras.respaldo_por_quitar'] & { reciboId?: string };

/**
 * Al anular la factura de un recibo, anula las rebajas que hizo (un recibo no admite notas, así que toda rebaja suya es
 * de su factura). Lo que entró después, ya sin IVA, se anula antes: si no, quedaría por recibir una parte.
 */
export class QuitarRespaldo {
  private readonly anulador: AnularDocumento;

  constructor(private readonly dependencias: DependenciasDeRecepciones) {
    this.anulador = new AnularDocumento(dependencias, 'rebaja_de_costo');
  }

  /** @throws CostoDelReciboOcupado si se apartó una línea o hubo recepciones con el costo ya neto; MesCerrado si no se puede anular. */
  ejecutar(operador: Operador, { lineaIds, motivo }: Datos): Promise<void> {
    const { unidadDeTrabajo, lineas, consultas, publicadorEventos, ligas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Antes de leer: que nadie reciba ni aparte una línea mientras se devuelve su IVA.
      await lineas.bloquear(lineaIds);
      const leidas = await lineas.buscar(lineaIds);
      // Apartada, su costo neto ya pasó del puente al gasto: devolver el IVA al puente lo dejaría ahí para siempre.
      const apartada = leidas.find((linea) => linea.descartada);
      if (apartada) throw apartadaDespuesDeLaFactura(apartada.documento);
      const recibos = [...new Set(leidas.map((linea) => linea.documentoId))];
      for (const reciboId of recibos) {
        const rebajas = await consultas.documentos({
          documentoDeCompraId: reciboId,
          clase: 'rebaja_de_costo',
          estado: 'vigente',
        });
        for (const rebaja of rebajas) {
          // La rebaja de una liga es la diferencia de precio, no el IVA de esta factura: se deshace al desligar.
          if (await ligas.esDocumentoDeAjuste(rebaja.id)) continue;
          await publicadorEventos.publicar(
            await this.anulador.anularEnLaTransaccion(operador, { documentoId: rebaja.id, motivo }),
          );
        }
      }
      await this.exigirSinRecepcionesNetas(lineaIds);
    });
  }

  /** Sin las rebajas, lo recibido antes de la factura vale más que el costo neto; lo recibido después, no. */
  private async exigirSinRecepcionesNetas(lineaIds: readonly string[]): Promise<void> {
    for (const linea of await this.dependencias.lineas.buscar(lineaIds)) {
      if (linea.aplicadoCentavos > 0n && linea.aplicadoCentavos <= linea.costoCentavos)
        throw recibidaDespuesDeLaFactura(linea.documento);
    }
  }
}
