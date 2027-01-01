import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { proporcionDeLaTanda } from '../../../dominio/cantidades.js';
import { aCentavos } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { SolicitudDeOrden, VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { PoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';

export interface Gastos {
  /** En centavos: lo que va al costo. */
  manoDeObra: bigint;
  gastosIndirectos: bigint;
  /** Lo que la receta propone para lo preparado. */
  propuesto: { manoDeObra: bigint; gastosIndirectos: bigint };
  avisos: string[];
}

const AVISO_DE_GASTO =
  'Anotó más sueldos o gas de lo que propone la receta: con poca producción el gasto fijo no debe cargarse completo.';

interface Pedido {
  solicitud: SolicitudDeOrden & { cantidadPreparada: string };
  version: VersionDto;
  politica: PoliticaDeProduccion;
  vista: VistaDeOrdenes;
  seSalvoAlgo: boolean;
}

function propuestoPara({ solicitud, version, politica }: Pedido): Gastos['propuesto'] {
  if (!politica.incluirManoDeObra) return { manoDeObra: 0n, gastosIndirectos: 0n };
  const tanda = { preparada: solicitud.cantidadPreparada, rendimiento: version.rendimiento };
  return {
    manoDeObra: proporcionDeLaTanda(aCentavos(version.manoDeObra ?? '0'), tanda),
    gastosIndirectos: proporcionDeLaTanda(aCentavos(version.gastosIndirectos ?? '0'), tanda),
  };
}

function exigirQuePuedaEscribirlos({ solicitud, politica, vista, seSalvoAlgo }: Pedido): void {
  const escritos = [solicitud.manoDeObra, solicitud.gastosIndirectos].filter((monto) => monto !== null);
  const hayMonto = escritos.some((monto) => aCentavos(monto) > 0n);
  if (!politica.incluirManoDeObra && hayMonto) {
    throw new LoteMalEscrito('La empresa no suma sueldos ni gas al costo.');
  }
  if (escritos.length && !vista.verCostos) throw new AccesoDenegado('No puede escribir sueldos ni gas.');
  if (!seSalvoAlgo && hayMonto) throw new LoteMalEscrito('Si se perdió todo, los sueldos y el gas no van al costo.');
}

/** Sueldos y gas del lote: lo escrito o, si no, lo que propone la receta; nada si se perdió todo. */
export function calcularGastos(pedido: Pedido): Gastos {
  exigirQuePuedaEscribirlos(pedido);
  const { solicitud, politica, seSalvoAlgo } = pedido;
  const propuesto = propuestoPara(pedido);
  if (!politica.incluirManoDeObra || !seSalvoAlgo) {
    return { manoDeObra: 0n, gastosIndirectos: 0n, propuesto, avisos: [] };
  }
  const escrito = (monto: string | null, sugerido: bigint) => (monto === null ? sugerido : aCentavos(monto));
  const manoDeObra = escrito(solicitud.manoDeObra, propuesto.manoDeObra);
  const gastosIndirectos = escrito(solicitud.gastosIndirectos, propuesto.gastosIndirectos);
  const seExcede = manoDeObra > propuesto.manoDeObra || gastosIndirectos > propuesto.gastosIndirectos;
  return { manoDeObra, gastosIndirectos, propuesto, avisos: seExcede ? [AVISO_DE_GASTO] : [] };
}
