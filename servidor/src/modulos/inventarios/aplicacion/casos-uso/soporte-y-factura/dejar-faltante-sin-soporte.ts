import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AVISO_DE_FALTANTE_DE_UN_ANIO_ANTERIOR,
  AVISO_DE_IVA_AL_DEJAR_SIN_SOPORTE,
  avisosDeRepartos,
} from '../../../dominio/avisos-de-soporte.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import { AVISO_SIN_DATOS_FISCALES, reglaDeIva } from '../../../dominio/regla-de-iva.js';
import type { AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeDejarSinSoporte } from '../../dto/soporte-y-factura.dto.js';
import { LineaSinMovimiento } from '../../errores-de-soporte-y-factura.js';
import {
  SIN_RESPUESTA,
  type CostoDeFaltante,
  type HuellaDeArchivo,
  type LineaConFactura,
} from '../../puertos/soporte-y-factura.js';
import { auditarLineas, respuestaDelAjuste, tomarConSoporte } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';
import { esDeUnAnioAnterior, eventosDeSoporte } from './eventos-de-soporte.js';

type Tomado = Awaited<ReturnType<typeof tomarConSoporte>>;

interface Retirado {
  tomado: Tomado;
  regimenDeIva: string | null;
  costos: ReadonlyMap<string, CostoDeFaltante>;
  hoy: string;
  vista: VistaDelKardex;
}

/**
 * Deja sin soporte un faltante aprobado, con motivo (§INV-SF G.4): conserva el archivo, pone la marca si la regla la
 * pide y hace la partida contraria a completarlo. No pide otra persona: es la opción conservadora.
 */
export class DejarFaltanteSinSoporte {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /** @throws RecursoNoEncontrado, SoporteNoCorregible, LineaSinMovimiento, DocumentoInvalido (falta el motivo). */
  async ejecutar(operador: Operador, pedido: SolicitudDeDejarSinSoporte, vista: VistaDelKardex): Promise<AjusteDto> {
    const motivo = textoObligatorio(pedido.motivo, 'Motivo', 300);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const tomado = await tomarConSoporte(this.dependencias, pedido);
      const { ajuste, afectadas } = tomado;
      // Se revisan todas antes de escribir: sin su salida no se sabe cuánto cambia de cuenta.
      if (afectadas.some((linea) => !linea.movimientoId)) throw new LineaSinMovimiento();
      const retirado = await this.preparar(operador, tomado, vista);
      const antes = await this.dependencias.consultasDeAjustes.obtener(ajuste.id);
      const archivoAnterior = await this.retirar(retirado);
      await auditarLineas(this.dependencias, {
        ajusteId: ajuste.id,
        accion: 'quitar',
        operacion: 'dejar_sin_soporte',
        antes,
        lineaIds: afectadas.map(({ id }) => id),
        archivoAnterior,
        motivo,
      });
      await this.publicar(operador, retirado);
      const avisos = await this.avisos(retirado);
      return respuestaDelAjuste(this.dependencias, { ajusteId: ajuste.id, vista, avisos });
    });
  }

  /** El candado de los artículos va antes de escribir `con_soporte` y de leer los costos. */
  private async preparar(operador: Operador, tomado: Tomado, vista: VistaDelKardex): Promise<Retirado> {
    const { almacen, fiscal, soporteYFactura, reloj } = this.dependencias;
    await almacen.bloquear(tomado.afectadas.map((linea) => linea.articuloId));
    const costos = await soporteYFactura.costosDeFaltantes(tomado.afectadas.map(({ id }) => id));
    const regimenDeIva = await fiscal.regimenDeIvaEn(tomado.ajuste.fecha);
    return { tomado, costos, regimenDeIva, hoy: await reloj.hoy(operador), vista };
  }

  private async retirar({ tomado, regimenDeIva }: Retirado): Promise<HuellaDeArchivo | null> {
    const { soporteYFactura, archivos, ajustes } = this.dependencias;
    let desligado: HuellaDeArchivo | null = null;
    let marcada = false;
    for (const linea of tomado.afectadas) {
      const cambio = this.sinSoporte(linea, regimenDeIva);
      await soporteYFactura.cambiarSoporte({ ajusteId: tomado.ajuste.id, lineaId: linea.id }, cambio);
      desligado = await archivos.desligar(linea.id, linea.soporteArchivoId!);
      marcada ||= cambio.requiereFactura;
    }
    if (marcada) await soporteYFactura.marcarDocumento((await ajustes.documentoDelAjuste(tomado.ajuste.id))!);
    return desligado;
  }

  /** La marca nunca se quita, y «No se factura» por la causa exceptuada deja de sostenerse sin soporte. */
  private sinSoporte(linea: LineaConFactura, regimenDeIva: string | null) {
    const iva = reglaDeIva(regimenDeIva, { tipo: 'faltante', causa: linea.causa, conSoporte: false });
    return {
      soporteNumero: null,
      soporteFecha: null,
      soporteArchivoId: null,
      soporteCompletadoEl: null,
      conSoporte: false,
      requiereFactura: linea.requiereFactura || iva.requiereFactura,
      ...(linea.sinFacturaPor === 'causa_exceptuada' && SIN_RESPUESTA),
    };
  }

  private async publicar(operador: Operador, { tomado, costos, hoy }: Retirado): Promise<void> {
    const lineas = tomado.afectadas.map((linea) => ({ linea, costo: costos.get(linea.id)!.costoQueFalta }));
    const cambio = { ajusteId: tomado.ajuste.id, lineas, hoy, conSoporte: false };
    await this.dependencias.publicadorEventos.publicar(await eventosDeSoporte(this.dependencias, operador, cambio));
  }

  /** Cada aviso una sola vez, aunque se dejen varias líneas. */
  private async avisos(retirado: Retirado): Promise<string[]> {
    const { tomado, costos, regimenDeIva, hoy, vista } = retirado;
    const ajuste = await this.dependencias.consultasDeAjustes.obtener(tomado.ajuste.id);
    const ids = tomado.afectadas.map(({ id }) => id);
    const pendiente = ajuste.lineas.some((l) => ids.includes(l.id) && l.factura.estado === 'pendiente');
    const conCosto = [...costos.values()].filter((costo) => costo.costoQueFalta > 0n);
    const anterior = esDeUnAnioAnterior(tomado.ajuste.fecha, hoy);
    const repartos = anterior ? [] : conCosto.map((costo) => costo.repartosVigentes);
    return [
      ...(pendiente && ajuste.generaDebitoFiscal ? [AVISO_DE_IVA_AL_DEJAR_SIN_SOPORTE] : []),
      ...(anterior && conCosto.length > 0 ? [AVISO_DE_FALTANTE_DE_UN_ANIO_ANTERIOR] : []),
      ...avisosDeRepartos(repartos, vista.verCostos),
      ...(regimenDeIva === null ? [AVISO_SIN_DATOS_FISCALES] : []),
    ];
  }
}
