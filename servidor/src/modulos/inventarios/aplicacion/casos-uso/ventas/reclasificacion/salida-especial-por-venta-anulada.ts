import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { HechoQueReclasifica } from '../../../../../core/contratos/inventarios-ordenes.contratos.js';
import { reglaDeIva } from '../../../../dominio/regla-de-iva.js';
import { avisosPropiosDeLaCausa, planDeSalidaEspecial } from '../../../../dominio/salida-especial.js';
import { eventoDeSalidaEspecial } from '../../../kardex/eventos-del-kardex.js';
import { RegistradorDeDocumento } from '../../../kardex/registrador-de-documento.js';
import type {
  DatosDeReclasificacion,
  DependenciasDeReclasificacion,
  Reemplazo,
  SalidaPorReemplazar,
} from './dependencias.js';
import { renglonDeLaSalida } from './salidas-por-reemplazar.js';

type Especial = Extract<HechoQueReclasifica, { tipo: 'salida_especial' }>;

/** La salida especial (retiro, donación o muestra) que reemplaza una salida por venta anulada. */
export class SalidaEspecialPorVentaAnulada {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeReclasificacion) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  async registrar(
    operador: Operador,
    { datos, salida }: { datos: DatosDeReclasificacion; salida: SalidaPorReemplazar },
    hecho: Especial,
  ) {
    const { fiscal, catalogos } = this.dependencias;
    const iva = reglaDeIva(await fiscal.regimenDeIvaEn(datos.fecha), { tipo: 'salida_especial', causa: hecho.causa });
    const plan = this.planDe({ datos, salida }, hecho, iva.requiereFactura);
    const ids = plan.renglones.map((renglon) => renglon.articuloId);
    const articulos = new Map((await catalogos.articulos(ids)).map((a) => [a.id, a]));
    const { documento, movimientos, eventosDeRecalculo } = await this.registrador.registrar(operador, {
      plan,
      articulos,
    });
    const evento = eventoDeSalidaEspecial({ empresaId: operador.empresaId, documento, movimientos, articulos });
    const propios = iva.requiereFactura ? avisosPropiosDeLaCausa(hecho.causa) : [];
    const reemplazo: Reemplazo = { documento, ajuste: null, avisos: [...iva.avisos, ...propios] };
    return { reemplazo, eventos: [evento, ...eventosDeRecalculo] };
  }

  private planDe(
    { datos, salida }: { datos: DatosDeReclasificacion; salida: SalidaPorReemplazar },
    { causa, soporte, entregadoA }: Especial,
    requiereFactura: boolean,
  ) {
    const plan = planDeSalidaEspecial({
      fecha: datos.fecha,
      bodegaId: salida.documento.bodegaId!,
      observaciones: `${datos.referencia} anulada: ${datos.motivo}`,
      causa,
      soporte,
      entregadoA,
      requiereFactura,
      renglones: salida.renglones.map(renglonDeLaSalida),
    });
    return {
      ...plan,
      moduloDeOrigen: datos.modulo,
      documentoDeOrigenId: salida.origenId,
      documentoRelacionadoId: salida.documento.id,
    };
  }
}
