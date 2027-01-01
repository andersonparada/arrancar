import { CalculadorDeMerma } from '../aplicacion/casos-uso/mermas/calculador-de-merma.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { AprobarAjuste } from '../aplicacion/casos-uso/ajustes/aprobar-ajuste.js';
import { CompletarSoporteDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/completar-soporte-de-ajuste.js';
import type { DependenciasDeAjustes } from '../aplicacion/casos-uso/ajustes/dependencias-de-ajustes.js';
import { sinCorrecciones } from '../aplicacion/casos-uso/ajustes/guardia-de-correcciones.js';
import { AnularAjuste, RechazarAjuste } from '../aplicacion/casos-uso/ajustes/rechazar-y-anular-ajuste.js';
import { RegistrarAjuste } from '../aplicacion/casos-uso/ajustes/registrar-ajuste.js';
import { AbrirSoporteDeAjuste, SubirSoporteDeAjuste } from '../aplicacion/casos-uso/ajustes/soportes-de-ajuste.js';
import { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import type { DependenciasDeSoporteYFactura } from '../aplicacion/casos-uso/soporte-y-factura/dependencias.js';
import type { DependenciasDeSalidasEspeciales } from '../aplicacion/casos-uso/movimientos/registrar-salida-especial.js';
import type { LineaDeAjusteSolicitada, SolicitudDeAjuste, VistaDelAjuste } from '../aplicacion/dto/ajuste.dto.js';
import type { ClaseDeDocumento } from '../dominio/documento.js';
import { CalculosDeMermaEnMemoria } from './dobles-de-mermas.js';
import { AjustesEnMemoria, CorreccionesEnMemoria } from './dobles-de-ajustes.js';
import { FiscalFijo, PoliticaFija, SoportesEnMemoria } from './dobles-del-entorno-de-ajustes.js';
import { ArchivosDeSoporteEnMemoria, SoporteYFacturaEnMemoria } from './dobles-de-soporte-y-factura.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from './escenario-del-kardex.js';

/** Quien aprueba: una persona distinta de la que registra (segregación de funciones). */
export const OTRO_USUARIO = 'usuario-aprobador';

/** El kardex en memoria más lo de los ajustes y las salidas especiales: régimen de IVA, política, soportes y correcciones. */
export class EscenarioDeAjustes extends EscenarioDelKardex {
  readonly fiscal = new FiscalFijo();
  readonly ajustes = new AjustesEnMemoria(this.kardex, this.fiscal);
  readonly correcciones = new CorreccionesEnMemoria(this.kardex, this.ajustes);
  readonly politica = new PoliticaFija();
  readonly soportes = new SoportesEnMemoria();
  readonly calculosDeMerma = new CalculosDeMermaEnMemoria();
  readonly mermas = new CalculadorDeMerma(this.calculosDeMerma, {
    regimenesEn: async () => ({ iva: null, isr: null }),
  });
  readonly vistaDelAjuste: VistaDelAjuste = { ...this.vista, puedeAprobar: true };
  readonly aprobador: Operador = { ...this.operador, usuarioId: OTRO_USUARIO };

  get dependenciasDeAjustes(): DependenciasDeAjustes {
    return {
      ...this.dependencias,
      ajustes: this.ajustes,
      consultasDeAjustes: this.ajustes,
      correcciones: this.correcciones,
      fiscal: this.fiscal,
      politica: this.politica,
      soportes: this.soportes,
      soporteYFactura: this.soporteYFactura,
      mermas: this.mermas,
    };
  }

  readonly soporteYFactura = new SoporteYFacturaEnMemoria(this.ajustes, this.kardex);
  readonly archivos = new ArchivosDeSoporteEnMemoria(() =>
    [...this.ajustes.guardados.values()].flatMap((ajuste) => ajuste.lineas),
  );

  get dependenciasDeSoporteYFactura(): DependenciasDeSoporteYFactura {
    return { ...this.dependenciasDeAjustes, archivos: this.archivos };
  }

  get dependenciasDeSalidasEspeciales(): DependenciasDeSalidasEspeciales {
    return { ...this.dependencias, fiscal: this.fiscal };
  }

  /** Una línea de faltante de `cantidad` lb (con signo) del primer artículo, sin causa que la exceptúe. */
  linea(cantidad: string, cambios: Partial<LineaDeAjusteSolicitada> = {}): LineaDeAjusteSolicitada {
    return {
      articuloId: ARTICULO,
      loteId: null,
      cantidad,
      unidadId: null,
      causa: cantidad.startsWith('-') ? 'sin_causa_exceptuada' : 'sobrante',
      movimientoDeOrigenId: null,
      soporteNumero: null,
      costoTotal: null,
      observacion: null,
      ...cambios,
    };
  }

  ajuste(lineas: LineaDeAjusteSolicitada[], cambios: Partial<SolicitudDeAjuste> = {}): SolicitudDeAjuste {
    return { fecha: '2026-09-05', bodegaId: BODEGA, observaciones: null, lineas, ...cambios };
  }

  registrarAjuste(lineas: LineaDeAjusteSolicitada[], cambios: Partial<SolicitudDeAjuste> = {}) {
    const caso = new RegistrarAjuste(this.dependenciasDeAjustes);
    return caso.ejecutar(this.operador, this.ajuste(lineas, cambios), this.vistaDelAjuste);
  }

  aprobarAjuste(ajusteId: string, operador: Operador = this.aprobador) {
    return new AprobarAjuste(this.dependenciasDeAjustes).ejecutar(operador, { ajusteId }, this.vista);
  }

  rechazarAjuste(ajusteId: string, motivo = 'No procede') {
    return new RechazarAjuste(this.dependenciasDeAjustes).ejecutar(this.aprobador, { ajusteId, motivo }, this.vista);
  }

  anularAjuste(ajusteId: string, motivo = 'Se registró mal') {
    return new AnularAjuste(this.dependenciasDeAjustes).ejecutar(this.aprobador, { ajusteId, motivo }, this.vista);
  }

  subirSoporte(ajusteId: string, lineaId: string) {
    const caso = new SubirSoporteDeAjuste(this.dependenciasDeSoporteYFactura);
    const contenido = Buffer.from('%PDF-1.7 acta');
    return caso.ejecutar(this.operador, { ajusteId, lineaId, contenido, nombre: 'acta.pdf' }, this.vista);
  }

  completarSoporte(ajusteId: string, lineaId: string, soporteNumero: string | null = 'Acta 1') {
    const caso = new CompletarSoporteDeAjuste(this.dependenciasDeSoporteYFactura);
    const archivo = { contenido: Buffer.from('%PDF-1.7 acta'), nombre: 'acta.pdf' };
    const pedido = { ajusteId, lineaId, archivo, soporteNumero, soporteFecha: null };
    return caso.ejecutar(this.aprobador, pedido, this.vista);
  }

  abrirSoporte(ajusteId: string, lineaId: string) {
    return new AbrirSoporteDeAjuste(this.dependenciasDeAjustes).ejecutar(this.operador, { ajusteId, lineaId });
  }

  /** Anular un documento de una clase con la guardia que impide anular una salida ya corregida. */
  anularConGuardia(clase: ClaseDeDocumento, documentoId: string) {
    const guardia = sinCorrecciones(this.correcciones);
    return new AnularDocumento(this.dependencias, clase, guardia).ejecutar(
      this.operador,
      { documentoId, motivo: 'Error' },
      this.vista,
    );
  }
}
