import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale, proporcionDeLaTanda, type Tanda } from '../../../dominio/cantidades.js';
import { aCentavos, deCentavos } from '../../../dominio/decimales.js';
import type { ParaAnotarDto, PropuestaDeLoteDto } from '../../dto/captura.dto.js';
import type { VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { versionParaLote } from './preparar-receta.js';
import { datosDeVarios } from './propuesta-de-varios.js';
import { salidasDe, type DatosDePropuesta } from './salidas-propuestas.js';

/** Las recetas y bodegas que se ofrecen al anotar un lote, con lo último que se usó. */
export class ConsultarParaAnotar {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador): Promise<ParaAnotarDto> {
    const { unidadDeTrabajo, recetas, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const lista = await recetas.listar({}, hoy);
      const porLote = lista.filter((r) => r.seHace === 'por_lote' && r.versionVigente !== null);
      return {
        hoy,
        recetas: porLote.map(({ id, nombre, articuloNombre, rinde }) => ({ id, nombre, articuloNombre, rinde })),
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
  bodegaDeInsumosId?: string | undefined;
  vista: VistaDeOrdenes;
}

function ingredientesDe(version: VersionDto, tanda: Tanda): PropuestaDeLoteDto['ingredientes'] {
  return version.renglones.map(({ id, nombre, veces, esBase, articulos }) => ({
    ...{ renglonId: id, nombre, esBase },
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

type DatosDeArmado = DatosDePropuesta & { pedido: PedidoDePropuesta };

/** Lo que debería salir de la bodega para lo preparado: lo que la pantalla trae ya lleno. */
export class ProponerLote {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /** @throws RecursoNoEncontrado, RecetaInactiva, RecetaNoEsPorLote, RecetaSinVersionEnLaFecha. */
  ejecutar(operador: Operador, pedido: PedidoDePropuesta): Promise<PropuestaDeLoteDto> {
    const { unidadDeTrabajo, recetas, politica } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetas.obtener(pedido.recetaId);
      const version = versionParaLote(receta, pedido.fecha);
      return this.armar(operador, { receta, version, pedido, politica: await politica.paraEmpresa(operador) });
    });
  }

  private async armar(operador: Operador, datos: DatosDeArmado): Promise<PropuestaDeLoteDto> {
    const { receta, version, pedido, politica } = datos;
    const { rendimiento, unidadNombre, preparacion } = version;
    const preparada = pedido.preparada ?? rendimiento;
    const tanda = { preparada, rendimiento };
    const salen = await salidasDe(this.dependencias, operador, datos);
    const conVencimiento = salen.filter((uno) => uno.llevaVencimiento);
    const deUno = receta.articuloId !== null;
    const propuesta = {
      ingredientes: ingredientesDe(version, tanda),
      productos: deUno ? [] : salen.map(({ llevaLotes: _, ...producto }) => producto),
    };
    const deVarios = deUno
      ? { ...propuesta, enBodega: [], otrosArticulos: [] }
      : await datosDeVarios(this.dependencias, operador, { version, propuesta, bodegaId: pedido.bodegaDeInsumosId });
    return {
      ...{ recetaId: receta.id, rinde: receta.rinde, fecha: pedido.fecha, preparada, rendimiento },
      ...{ unidadNombre, preparacion, ...deVarios },
      gastos: gastosDe(version, tanda, { ...politica, ...pedido.vista }),
      pideCodigoDeLote: salen.some((uno) => uno.llevaLotes) && !politica.codigoAutomatico,
      llevaVencimiento: conVencimiento.length > 0,
      venceEl: deUno ? (conVencimiento[0]?.venceEl ?? null) : null,
    };
  }
}
