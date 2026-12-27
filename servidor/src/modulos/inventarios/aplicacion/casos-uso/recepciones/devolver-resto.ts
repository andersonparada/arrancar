import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RestoDeCompraDevuelto } from '../../../dominio/eventos-de-restos.js';
import { CompraAnuladaNoSeDevuelve, LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { RestoNoVigente } from '../../../dominio/errores-de-restos.js';
import { consumidoDeLinea, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { RestoDevueltoDto } from '../../dto/restos.dto.js';
import type { Resto } from '../../puertos/repositorio-de-restos.js';
import { restoParaAuditoria } from './auditoria-del-resto.js';
import { exigirSinNotasAlSaldo } from './exigir-sin-notas-al-saldo.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';
import { datosDelResto } from './evento-del-resto.js';

export class DevolverResto {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * El monto descartado vuelve a estar pendiente (en las dos líneas si era una compensación). El resto queda como
   * historia, con auditoría (`devolver`) y el evento que deshace su partida.
   * @throws RestoNoVigente y CompraAnuladaNoSeDevuelve si el documento de alguna de sus líneas está anulado.
   */
  ejecutar(operador: Operador, restoId: string): Promise<RestoDevueltoDto> {
    const { unidadDeTrabajo, restos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { resto, lineas } = await this.leer(restoId);
      await exigirSinNotasAlSaldo(this.dependencias, { causa: resto.causa, facturaId: resto.documentoId });
      const fecha = await reloj.hoy(operador);
      await restos.devolver(resto.id, { usuarioId: operador.usuarioId, ahora: new Date(), fecha });
      await this.anotar({ resto, lineas, fecha });
      return { restoId, lineaId: resto.lineaId };
    });
  }

  /** Lee el resto, toma el candado de sus líneas y lo vuelve a leer: otro pudo devolverlo mientras tanto. */
  private async leer(restoId: string): Promise<{ resto: Resto; lineas: LineaDeCompra[] }> {
    const { restos, lineas } = this.dependencias;
    const antes = await restos.buscar(restoId);
    if (!antes) throw new RestoNoVigente();
    const ids = [antes.lineaId, ...(antes.lineaDeNotaId ? [antes.lineaDeNotaId] : [])];
    await lineas.bloquear(ids);
    const resto = await restos.buscar(restoId);
    if (!resto?.vigente) throw new RestoNoVigente();
    const halladas = await lineas.buscar(ids);
    const enOrden = ids.map((id) => halladas.find((linea) => linea.lineaId === id));
    if (enOrden.some((linea) => !linea)) throw new LineaNoRecibible();
    if (enOrden.some((linea) => !linea!.documentoVigente)) throw new CompraAnuladaNoSeDevuelve();
    return { resto, lineas: enOrden as LineaDeCompra[] };
  }

  private async anotar({ resto, lineas, fecha }: { resto: Resto; lineas: LineaDeCompra[]; fecha: string }) {
    const { auditoria, publicadorEventos } = this.dependencias;
    await auditoria.registrar({
      recurso: 'inventarios.recepciones',
      registroId: resto.lineaId,
      accion: 'devolver',
      anterior: { ...restoParaAuditoria(resto, lineas), motivoDelDescarte: resto.motivo },
    });
    // Las líneas se leyeron con el resto todavía vigente: su tramo empieza antes de él.
    const desde = lineas.map((linea) => consumidoDeLinea(linea) - resto.montoCentavos);
    await publicadorEventos.publicar([new RestoDeCompraDevuelto(datosDelResto({ resto, lineas, desde, fecha }))]);
  }
}
