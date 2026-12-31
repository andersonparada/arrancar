import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirOtraPersona, motivoConLoDelDueno } from '../../../dominio/ajuste.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import { revisarFechaDeSoporte } from '../../../dominio/soporte-de-faltante.js';
import type { AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeCorregirSoporte } from '../../dto/soporte-y-factura.dto.js';
import { SoporteDeLoPropio, SoporteSinCambios } from '../../errores-de-soporte-y-factura.js';
import type { HuellaDeArchivo, LineaConFactura } from '../../puertos/soporte-y-factura.js';
import { sobreLoPropio } from '../ajustes/sobre-lo-propio.js';
import { auditarLineas, respuestaDelAjuste, tomarConSoporte } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

interface SoporteNuevo {
  soporteNumero: string;
  soporteFecha: string | null;
  soporteArchivoId: string;
}

type Tomado = Awaited<ReturnType<typeof tomarConSoporte>>;

const sinCambios = (linea: LineaConFactura, nuevo: SoporteNuevo): boolean =>
  linea.soporteNumero === nuevo.soporteNumero &&
  linea.soporteFecha === nuevo.soporteFecha &&
  linea.soporteArchivoId === nuevo.soporteArchivoId;

/**
 * Corrige el número, la fecha o el archivo del soporte de un faltante aprobado, con motivo (§INV-SF G.3). No toca la
 * marca ni la respuesta de la factura y no hace partida. Lo hace otra persona que la que registró el ajuste.
 */
export class CorregirSoporteDeFaltante {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /**
   * @throws RecursoNoEncontrado, SoporteNoCorregible, SoporteDeLoPropio, SoporteNoValido, SoporteSinCambios,
   * FechaDeSoporteNoValida, DocumentoInvalido (falta el motivo o el número).
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeCorregirSoporte, vista: VistaDelKardex): Promise<AjusteDto> {
    const motivo = textoObligatorio(pedido.motivo, 'Motivo', 300);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const tomado = await tomarConSoporte(this.dependencias, pedido);
      const porElDueno = await this.exigirOtra(operador, tomado);
      const nuevo = await this.soporteNuevo(operador, pedido, tomado.linea);
      const antes = await this.dependencias.consultasDeAjustes.obtener(tomado.ajuste.id);
      const archivoAnterior = await this.cambiar(tomado, nuevo);
      await auditarLineas(this.dependencias, {
        ajusteId: tomado.ajuste.id,
        accion: 'corregir',
        operacion: 'corregir_soporte',
        antes,
        lineaIds: tomado.afectadas.map(({ id }) => id),
        archivoAnterior,
        motivo: motivoConLoDelDueno(motivo, porElDueno),
      });
      return respuestaDelAjuste(this.dependencias, { ajusteId: tomado.ajuste.id, vista });
    });
  }

  private async exigirOtra(operador: Operador, { ajuste }: Tomado): Promise<boolean> {
    const { creadoPor } = ajuste;
    const { permitido, porElDueno } = await sobreLoPropio(this.dependencias.politica, operador, creadoPor);
    exigirOtraPersona({ creadoPor, aprobador: operador.usuarioId, permitido }, () => new SoporteDeLoPropio());
    return porElDueno;
  }

  /** El número y la fecha son los que quedan; sin archivo nuevo se conserva el actual. */
  private async soporteNuevo(
    operador: Operador,
    pedido: SolicitudDeCorregirSoporte,
    linea: LineaConFactura,
  ): Promise<SoporteNuevo> {
    const nuevo = {
      soporteNumero: textoObligatorio(pedido.soporteNumero, 'Número del soporte', 60),
      soporteFecha: pedido.soporteFecha,
      soporteArchivoId: pedido.soporteArchivoId ?? linea.soporteArchivoId!,
    };
    const hoy = await this.dependencias.reloj.hoy(operador);
    revisarFechaDeSoporte({ numero: nuevo.soporteNumero, fecha: nuevo.soporteFecha }, hoy);
    if (sinCambios(linea, nuevo)) throw new SoporteSinCambios();
    if (nuevo.soporteArchivoId !== linea.soporteArchivoId) {
      await this.dependencias.archivos.reclamar(nuevo.soporteArchivoId, operador.usuarioId);
    }
    return nuevo;
  }

  private async cambiar({ ajuste, afectadas }: Tomado, nuevo: SoporteNuevo): Promise<HuellaDeArchivo | null> {
    const { soporteYFactura, archivos } = this.dependencias;
    let desligado: HuellaDeArchivo | null = null;
    for (const linea of afectadas) {
      await soporteYFactura.cambiarSoporte({ ajusteId: ajuste.id, lineaId: linea.id }, nuevo);
      if (linea.soporteArchivoId !== nuevo.soporteArchivoId) {
        desligado = await archivos.desligar(linea.id, linea.soporteArchivoId!);
      }
    }
    return desligado;
  }
}
