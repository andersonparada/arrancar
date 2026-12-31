import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale, proporcionDeLaTanda, type Tanda } from '../../../dominio/cantidades.js';
import { aCentavos, deCentavos } from '../../../dominio/decimales.js';
import { LoteDeVariosNoDisponible } from '../../../dominio/errores-de-orden.js';
import { sumarDias } from '../../../dominio/fechas.js';
import type { ParaAnotarDto, PropuestaDeLoteDto } from '../../dto/captura.dto.js';
import type { VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { PoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { versionParaLote, type RecetaDeUnProducto } from './preparar-receta.js';

/** Las recetas y bodegas que se ofrecen al anotar un lote, con lo último que se usó. */
export class ConsultarParaAnotar {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador): Promise<ParaAnotarDto> {
    const { unidadDeTrabajo, recetas, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const lista = await recetas.listar({}, hoy);
      const porLote = lista.filter(
        (r) => r.seHace === 'por_lote' && r.versionVigente !== null && r.articuloId !== null,
      );
      return {
        hoy,
        recetas: porLote.map(({ id, nombre, articuloNombre }) => ({ id, nombre, articuloNombre })),
        bodegas: await consultas.bodegasActivas(),
        ultima: await consultas.ultimaCaptura(),
      };
    });
  }
}

export interface PedidoDePropuesta {
  recetaId: string;
  fecha: string;
  preparada?: string | undefined;
  vista: VistaDeOrdenes;
}

function ingredientesDe(version: VersionDto, tanda: Tanda): PropuestaDeLoteDto['ingredientes'] {
  return version.renglones.map(({ id, nombre, veces, articulos }) => ({
    renglonId: id,
    nombre,
    opciones: articulos.map(({ articuloId, articuloNombre, unidadId, unidadNombre, principal, ...a }) => ({
      ...{ articuloId, articuloNombre, unidadId, unidadNombre, principal },
      cantidad: cantidadQueSale({ ...a, veces }, tanda),
    })),
  }));
}

function gastosDe(
  version: VersionDto,
  tanda: Tanda,
  { incluirManoDeObra, verCostos }: { incluirManoDeObra: boolean; verCostos: boolean },
): PropuestaDeLoteDto['gastos'] {
  if (!incluirManoDeObra || !verCostos) return null;
  const parte = (monto = '0') => deCentavos(proporcionDeLaTanda(aCentavos(monto), tanda));
  return { manoDeObra: parte(version.manoDeObra), gastosIndirectos: parte(version.gastosIndirectos) };
}

/** Lo que debería salir de la bodega para lo preparado: lo que la pantalla trae ya lleno. */
export class ProponerLote {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /** @throws RecursoNoEncontrado, RecetaInactiva, RecetaNoEsPorLote, RecetaSinVersionEnLaFecha. */
  ejecutar(operador: Operador, pedido: PedidoDePropuesta): Promise<PropuestaDeLoteDto> {
    const { unidadDeTrabajo, recetas, politica } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetas.obtener(pedido.recetaId);
      const version = versionParaLote(receta, pedido.fecha);
      const { articuloId } = receta;
      if (articuloId === null) throw new LoteDeVariosNoDisponible();
      const datos = { receta: { ...receta, articuloId }, version, pedido };
      return this.armar(operador, { ...datos, politica: await politica.paraEmpresa(operador) });
    });
  }

  private async armar(
    operador: Operador,
    datos: {
      receta: RecetaDeUnProducto;
      version: VersionDto;
      pedido: PedidoDePropuesta;
      politica: PoliticaDeProduccion;
    },
  ): Promise<PropuestaDeLoteDto> {
    const { receta, version, pedido, politica } = datos;
    const { rendimiento, unidadNombre, preparacion, diasDeVida } = version;
    const preparada = pedido.preparada ?? rendimiento;
    const tanda = { preparada, rendimiento };
    const unidad = { articuloId: receta.articuloId, cantidad: '1', unidadId: version.unidadId };
    const [producto] = await this.dependencias.inventario.medir(operador, [unidad], true);
    const llevaVencimiento = producto!.manejaVencimiento;
    return {
      ...{ recetaId: receta.id, fecha: pedido.fecha, preparada, rendimiento, unidadNombre, preparacion },
      ingredientes: ingredientesDe(version, tanda),
      gastos: gastosDe(version, tanda, { ...politica, ...pedido.vista }),
      pideCodigoDeLote: producto!.manejaLotes && !politica.codigoAutomatico,
      llevaVencimiento,
      venceEl: llevaVencimiento && diasDeVida ? sumarDias(pedido.fecha, diasDeVida) : null,
    };
  }
}
