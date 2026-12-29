import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeBajaPorFacturar } from '../../../../core/contratos/inventarios-por-facturar.contratos.js';
import { bajaElCosto, planDeRebajaPorBonificacion, type TramoDeBaja } from '../../../dominio/baja-por-facturar.js';
import { BajaPorFacturarRegistrada } from '../../../dominio/eventos-por-facturar.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeCostoAjustado } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import type { BajaGuardada } from '../../puertos/ligas-por-facturar.js';
import type { DependenciasDeLigas } from './dependencias.js';
import { repartoDelAjuste } from './reparto-del-ajuste.js';

export interface BajaPorAsentar {
  baja: BajaGuardada;
  tramo: TramoDeBaja;
  entradaId: string;
  proveedorId: string;
}

interface Desglose {
  documentoId: string | null;
  enBodega: number;
  yaSalido: number;
  /** A dónde fue la rebaja, para que Contabilidad la asiente; nulo si la baja no bajó ningún costo. */
  ajuste: DatosDeBajaPorFacturar['ajuste'];
}

const SIN_REBAJA: Desglose = { documentoId: null, enBodega: 0, yaSalido: 0, ajuste: null };

/** Lo que dicen los eventos de una baja y de su reversa. */
export function datosDeLaBaja(
  operador: Operador,
  { baja, entradaId, proveedorId, articuloId }: Omit<BajaPorAsentar, 'tramo'> & { articuloId: string },
  { enBodega, yaSalido, ajuste }: Pick<Desglose, 'enBodega' | 'yaSalido' | 'ajuste'>,
): DatosDeBajaPorFacturar {
  return {
    ...{ empresaId: operador.empresaId, documentoId: baja.id, entradaId, proveedorId, articuloId },
    ...{ movimientoId: baja.movimientoId, fecha: baja.fecha, claseDeBaja: baja.claseDeBaja },
    montoCentavos: Number(baja.monto),
    enBodegaCentavos: enBodega,
    yaSalidoCentavos: yaSalido,
    ajuste,
  };
}

/** Guarda una baja; la bonificación además registra la rebaja que baja el costo en bodega y en lo ya salido. */
export class AsentadorDeBajas {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeLigas) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  async asentar(operador: Operador, datos: BajaPorAsentar): Promise<void> {
    const { bajas, publicadorEventos } = this.dependencias;
    const desglose = await this.rebajar(operador, datos);
    await bajas.agregar({ ...datos.baja, documentoDeAjusteId: desglose.documentoId });
    const { articuloId } = datos.tramo.saldo;
    const evento = datosDeLaBaja(operador, { ...datos, articuloId }, desglose);
    await publicadorEventos.publicar([new BajaPorFacturarRegistrada(evento)]);
  }

  private async rebajar(operador: Operador, { baja, tramo }: BajaPorAsentar): Promise<Desglose> {
    if (!bajaElCosto(baja.claseDeBaja) || baja.monto === 0n) return SIN_REBAJA;
    const { catalogos, publicadorEventos } = this.dependencias;
    const [articulo] = await catalogos.articulos([tramo.saldo.articuloId]);
    const articulos = new Map([[articulo!.id, articulo!]]);
    const plan = planDeRebajaPorBonificacion({ fecha: baja.fecha, bajaId: baja.id, motivo: baja.motivo, tramo });
    const registro = await this.registrador.registrar(operador, { plan, articulos });
    const { documento, movimientos } = registro;
    const pedido = { documentoId: documento.id, fecha: documento.fecha, movimientos };
    const desgloseDelCosto = await new EmisorDeCostos(this.dependencias).ajuste(operador, pedido);
    const { repartos } = desgloseDelCosto;
    await publicadorEventos.publicar(registro.eventosDeRecalculo);
    const hecho = { empresaId: operador.empresaId, documento, movimientos, articulos };
    const ajuste = eventoDeCostoAjustado(hecho, desgloseDelCosto).datos;
    // La rebaja viaja en negativo; la baja dice cuánto bajó.
    const { enBodega, yaSalido } = repartoDelAjuste({ repartos, eventosDeRecalculo: registro.eventosDeRecalculo });
    return { documentoId: documento.id, enBodega: Number(-enBodega), yaSalido: Number(-yaSalido), ajuste };
  }
}
