import { createHash, randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenInvalida, OrdenNoEditable } from '../../../dominio/errores.js';
import { emparejarLineas, entraABodega, precioDeLoRecibido } from '../../../dominio/recepcion.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { LineaPorAnotar, RecepcionAnotadaDto, SolicitudDeRecepcion } from '../../dto/recepcion.dto.js';
import { RecepcionYaGuardadaConOtrosDatos } from '../../errores.js';
import type { EntradaEnBodega, RenglonParaBodega } from '../../puertos/bodega.js';
import { exigirRevisionVista, ordenBloqueada, ordenLeida } from '../ordenes/dependencias.js';
import type { DependenciasDeRecepciones } from './dependencias.js';

export interface PedidoDeRecepcion {
  ordenId: string;
  solicitud: SolicitudDeRecepcion;
}

interface PorAnotar extends PedidoDeRecepcion {
  id: string;
  huella: string;
}

type Emparejada = { linea: OrdenDto['lineas'][number]; recibida: LineaPorAnotar };

function huellaDe({ ordenId, solicitud }: PedidoDeRecepcion): string {
  const { claveDeIdempotencia: _clave, revision: _revision, ...contenido } = solicitud;
  return createHash('sha256')
    .update(JSON.stringify({ ordenId, ...contenido }))
    .digest('hex');
}

/** Lo que de la recepción entra a una bodega, con el precio de la orden si está en quetzales. */
function renglonesParaBodega(orden: OrdenDto, emparejadas: Emparejada[]): RenglonParaBodega[] {
  return emparejadas
    .filter(({ linea }) => entraABodega(linea))
    .map(({ linea, recibida }) => ({
      lineaDeOrigenId: linea.id,
      articuloId: linea.articuloId!,
      unidadId: linea.unidadId,
      cantidad: recibida.cantidad,
      loteId: recibida.loteId,
      loteNuevo: recibida.loteNuevo,
      // En otra moneda el precio no se traduce solo: la bodega propone el suyo o queda «falta el precio».
      precio: orden.moneda === 'GTQ' ? precioDeLoRecibido(linea, recibida.cantidad) : null,
    }));
}

export class RegistrarRecepcion {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * Anota lo que llegó de una orden enviada. Lo que es producto para bodega entra a ella sin factura, al precio de la
   * orden; lo demás (y los servicios) queda como recibido. Repetir la misma solicitud devuelve el mismo recibo.
   * @throws OrdenNoEditable, OrdenCambiada, OrdenInvalida, RecepcionYaGuardadaConOtrosDatos y lo de Inventarios.
   */
  ejecutar(operador: Operador, pedido: PedidoDeRecepcion): Promise<RecepcionAnotadaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const porAnotar = { ...pedido, id: randomUUID(), huella: huellaDe(pedido) };
      return (await this.yaAnotada(porAnotar)) ?? this.anotar(operador, porAnotar);
    });
  }

  private async yaAnotada({ solicitud, huella }: PorAnotar): Promise<RecepcionAnotadaDto | null> {
    const previa = await this.dependencias.recepciones.porClave(solicitud.claveDeIdempotencia);
    if (!previa) return null;
    if (previa.hashDelContenido !== huella) throw new RecepcionYaGuardadaConOtrosDatos();
    return { recepcion: (await this.dependencias.consultasDeRecepciones.obtener(previa.id))!, avisos: [] };
  }

  private async anotar(operador: Operador, porAnotar: PorAnotar): Promise<RecepcionAnotadaDto> {
    const { ordenId, solicitud } = porAnotar;
    const orden = await ordenLeida(this.dependencias, ordenId);
    if (!orden.acciones.recibir) throw new OrdenNoEditable('Solo se recibe de una orden enviada.');
    if (solicitud.fecha > (await this.dependencias.reloj.hoy(operador)))
      throw new OrdenInvalida('La fecha en que llegó no puede ser futura.');
    const emparejadas = emparejarLineas(orden.lineas, solicitud.lineas);
    // Primero la bodega: sus candados se toman siempre antes que los de la orden.
    const entrada = await this.cargarABodega(operador, { porAnotar, orden, emparejadas });
    const bloqueada = await ordenBloqueada(this.dependencias, ordenId);
    const repetida = await this.yaAnotada(porAnotar);
    if (repetida) return repetida;
    exigirRevisionVista(bloqueada, solicitud.revision);
    bloqueada.anotarMovimiento();
    await this.dependencias.repositorio.guardar(bloqueada);
    await this.guardar(porAnotar, entrada);
    const recepcion = (await this.dependencias.consultasDeRecepciones.obtener(porAnotar.id))!;
    return { recepcion, avisos: entrada?.avisos ?? [] };
  }

  private async cargarABodega(
    operador: Operador,
    { porAnotar, orden, emparejadas }: { porAnotar: PorAnotar; orden: OrdenDto; emparejadas: Emparejada[] },
  ): Promise<EntradaEnBodega | null> {
    const renglones = renglonesParaBodega(orden, emparejadas);
    if (renglones.length === 0) return null;
    const { solicitud, id } = porAnotar;
    const { bodegaId, fecha, numeroDeVale, observaciones, claveDeIdempotencia } = solicitud;
    if (!bodegaId) throw new OrdenInvalida('Elija a qué bodega entra.');
    return this.dependencias.bodega.registrarEntrada(operador, {
      ...{ recepcionId: id, bodegaId, fecha, numeroDeVale, observaciones, claveDeIdempotencia, renglones },
      proveedorId: orden.proveedorId,
      recibidoPor: solicitud.recibio,
    });
  }

  private async guardar({ id, ordenId, solicitud, huella }: PorAnotar, entrada: EntradaEnBodega | null): Promise<void> {
    const { fecha, recibio, numeroDeVale, observaciones, claveDeIdempotencia, lineas } = solicitud;
    await this.dependencias.recepciones.agregar({
      ...{ id, ordenId, fecha, recibio, numeroDeVale, observaciones, claveDeIdempotencia },
      documentoDeInventarioId: entrada?.documentoId ?? null,
      hashDelContenido: huella,
      lineas: lineas.map(({ lineaDeOrdenId, cantidad, cantidadRechazada }) => ({
        lineaDeOrdenId,
        cantidad,
        cantidadRechazada,
      })),
    });
  }
}
