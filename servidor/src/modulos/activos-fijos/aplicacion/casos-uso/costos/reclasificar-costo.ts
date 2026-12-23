import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Activo } from '../../../dominio/activo.js';
import type { Costo, CostoId } from '../../../dominio/costo.js';
import { costoReclasificado } from '../../../dominio/reclasificacion-de-costo.js';
import {
  ActivoSinObraEnConstruccion,
  CostoAnteriorADivision,
  CostoDeActivoNegativo,
} from '../../../dominio/errores-de-costo.js';
import type { CostoDto } from '../../dto/costo.dto.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { datosDeAnulacion } from './datos-de-anulacion.js';
import { costosDeEvento, eventoDeCapitalizacion, eventoDeCostoAnulado } from './eventos-de-costos.js';

interface ReclasificacionPedida {
  costoId: string;
  activoDestinoId: string;
  motivo: string;
}

interface Activos {
  origen: Activo;
  destino: Activo;
}

/** Pasa un costo de un activo en construcción a otro, sin tocar Inventarios (U-7). */
export class ReclasificarCosto {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /**
   * Anula el costo en su activo (con motivo, en la auditoría y con cómo estaba) y lo vuelve a registrar igual en el
   * activo de destino, todo en la misma transacción. Los dos activos deben estar en construcción; el total del origen
   * ni el del destino pueden quedar negativos. El costo de una salida de Inventarios no se pasa: se devuelve la mercadería allá.
   * Publica `costo_anulado` y `activo_capitalizado`.
   * @throws RecursoNoEncontrado si el costo o un activo no existen.
   * @throws CostoNoAnulable si es el saldo inicial, de una división, de Inventarios o ya está anulado.
   * @throws CostoNoReclasificable si el destino es el mismo activo, el costo es de una mejora o trae archivo.
   * @throws ActivoSinObraEnConstruccion si alguno de los dos activos no está en construcción.
   * @throws CostoAnteriorADivision, CostoDeActivoNegativo, CostoInvalido (motivo).
   */
  ejecutar(operador: Operador, pedido: ReclasificacionPedida): Promise<CostoDto> {
    const { unidadDeTrabajo, consultasDeCostos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const nuevoId = await this.reclasificar(operador, pedido);
      return consultasDeCostos.obtener(nuevoId);
    });
  }

  private async reclasificar(operador: Operador, pedido: ReclasificacionPedida): Promise<string> {
    const { costos, auditoria, consultasDeCostos } = this.dependencias;
    const original = await this.cargar(pedido.costoId);
    const activos = await this.activos(original, pedido.activoDestinoId);
    const anterior = await consultasDeCostos.obtener(pedido.costoId);
    const nuevo = costoReclasificado(original, pedido.activoDestinoId);
    original.anular({ motivo: pedido.motivo, usuarioId: operador.usuarioId, ahora: new Date() });
    await costos.guardar(original);
    await costos.agregarVarios([nuevo]);
    await auditoria.registrar({
      recurso: 'activos-fijos.costos',
      registroId: pedido.costoId,
      accion: 'anular',
      anterior,
      motivo: pedido.motivo,
    });
    await this.publicar(operador, { activos, original, nuevo });
    return nuevo.id.valor;
  }

  private async publicar(
    operador: Operador,
    datos: { activos: Activos; original: Costo; nuevo: Costo },
  ): Promise<void> {
    const { activos, original, nuevo } = datos;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const anulacion = await datosDeAnulacion(this.dependencias, original, hoy);
    // El costo nuevo ya está guardado: la línea lo cuenta, así que su IVA es el de lo que había antes de él.
    const { linea } = anulacion;
    const antes = linea && {
      ...linea,
      capitalizadoCentavos: linea.capitalizadoCentavos - nuevo.instantanea().montoCentavos,
    };
    await this.dependencias.publicadorEventos.publicar([
      eventoDeCostoAnulado({ activo: activos.origen, incisoFiscal: await this.inciso(activos.origen) }, original, {
        ...anulacion,
        esReclasificacion: true,
      }),
      eventoDeCapitalizacion(
        { activo: activos.destino, incisoFiscal: await this.inciso(activos.destino) },
        costosDeEvento([nuevo], antes ? new Map([[antes.lineaId, antes]]) : new Map()),
        { hoy, esReclasificacion: true },
      ),
    ]);
  }

  private async cargar(costoId: string): Promise<Costo> {
    const { costos } = this.dependencias;
    const costo = await costos.buscar(Identificador.desde(costoId) as CostoId);
    if (!costo) throw new RecursoNoEncontrado('El costo');
    costo.exigirAnulable();
    if (await costos.esAnteriorAUnaDivisionVigente(costoId)) throw new CostoAnteriorADivision();
    return costo;
  }

  /** Bloquea los dos activos: los dos en construcción y el origen sin quedar con costo negativo. */
  private async activos(costo: Costo, activoDestinoId: string): Promise<Activos> {
    const { activoId, montoCentavos } = costo.instantanea();
    const encontrados = await this.dependencias.repositorio.buscarBloqueando([activoId, activoDestinoId]);
    const origen = encontrados.find((activo) => activo.id.valor === activoId);
    const destino = encontrados.find((activo) => activo.id.valor === activoDestinoId);
    if (!origen || !destino) throw new RecursoNoEncontrado('El activo');
    for (const activo of [origen, destino]) {
      const { estado, tipoDeRegistro, codigo } = activo.instantanea();
      if (tipoDeRegistro !== 'activo' || estado !== 'en_construccion') throw new ActivoSinObraEnConstruccion(codigo);
    }
    await this.exigirTotalesNoNegativos({ origen, destino }, montoCentavos);
    return { origen, destino };
  }

  private async exigirTotalesNoNegativos(activos: Activos, montoCentavos: number): Promise<void> {
    const [origenId, destinoId] = [activos.origen.id.valor, activos.destino.id.valor];
    const totales = await this.dependencias.costos.totalesVigentes([origenId, destinoId]);
    if ((totales.get(origenId) ?? 0) - montoCentavos < 0)
      throw new CostoDeActivoNegativo(activos.origen.instantanea().codigo);
    if ((totales.get(destinoId) ?? 0) + montoCentavos < 0)
      throw new CostoDeActivoNegativo(activos.destino.instantanea().codigo);
  }

  private async inciso(activo: Activo) {
    const clase = await this.dependencias.clases.buscar(Identificador.desde(activo.instantanea().claseId));
    return clase!.instantanea().incisoFiscal;
  }
}
