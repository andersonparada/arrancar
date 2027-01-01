import { AnularConteo } from '../aplicacion/casos-uso/conteos/anular-conteo.js';
import { AbrirConteo } from '../aplicacion/casos-uso/conteos/abrir-conteo.js';
import { CerrarConteo } from '../aplicacion/casos-uso/conteos/cerrar-conteo.js';
import { ContarArticulo } from '../aplicacion/casos-uso/conteos/contar-articulo.js';
import type { DependenciasDeConteos } from '../aplicacion/casos-uso/conteos/dependencias-de-conteos.js';
import { CorregirLineaDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/corregir-linea-de-ajuste.js';
import type { SolicitudDeConteo, SolicitudDeConteoDeArticulo } from '../aplicacion/dto/conteo.dto.js';
import type { SolicitudDeCorreccionDeLinea } from '../aplicacion/dto/ajuste.dto.js';
import { BodegasEnLosConteos } from './dobles-de-bodegas-en-conteo.js';
import { ConteosEnMemoria, PoliticaDeConteosFija } from './dobles-de-conteos.js';
import { ARTICULO, BODEGA, OTRO_ARTICULO } from './escenario-del-kardex.js';
import { EscenarioDeAjustes } from './escenario-de-ajustes.js';

/** El escenario de los ajustes más el inventario físico: dos artículos, una bodega y los conteos en memoria. */
export class EscenarioDeConteos extends EscenarioDeAjustes {
  readonly conteos = new ConteosEnMemoria(this.kardex, this.ajustes);
  readonly politicaDeConteos = new PoliticaDeConteosFija();

  constructor() {
    super();
    this.dependencias.conteoEnCurso = new BodegasEnLosConteos(this.conteos);
    this.conteos.categoriasDeArticulos.set(ARTICULO, 'categoria-1');
    this.conteos.categoriasDeArticulos.set(OTRO_ARTICULO, 'categoria-2');
    this.conteos.codigos.set('A-1', ARTICULO);
    this.conteos.codigos.set('7401234567890', ARTICULO);
    this.conteos.categorias.add('categoria-1');
  }

  get dependenciasDeConteos(): DependenciasDeConteos {
    return {
      ...this.dependenciasDeAjustes,
      conteos: this.conteos,
      consultasDeConteos: this.conteos,
      politicaDeConteos: this.politicaDeConteos,
      mermas: this.mermas,
    };
  }

  abrirConteo(cambios: Partial<SolicitudDeConteo> = {}) {
    const solicitud: SolicitudDeConteo = {
      bodegaId: BODEGA,
      categoriaId: null,
      fecha: null,
      participantes: null,
      observaciones: null,
      ...cambios,
    };
    return new AbrirConteo(this.dependenciasDeConteos).ejecutar(this.operador, solicitud);
  }

  contar(conteoId: string, contado: string, cambios: Partial<SolicitudDeConteoDeArticulo> = {}) {
    const solicitud: SolicitudDeConteoDeArticulo = {
      conteoId,
      articuloId: ARTICULO,
      codigo: null,
      loteId: null,
      unidadId: null,
      contado,
      observacion: null,
      ...cambios,
    };
    return new ContarArticulo(this.dependenciasDeConteos).ejecutar(this.operador, solicitud);
  }

  cerrarConteo(conteoId: string, confirmarNoContados = false, participantes: string | null = null) {
    const caso = new CerrarConteo(this.dependenciasDeConteos);
    return caso.ejecutar(this.operador, { conteoId, confirmarNoContados, participantes });
  }

  anularConteo(conteoId: string, motivo = 'Se abrió por error') {
    return new AnularConteo(this.dependenciasDeConteos).ejecutar(this.operador, { conteoId, motivo });
  }

  corregirLinea(cambios: SolicitudDeCorreccionDeLinea) {
    return new CorregirLineaDeAjuste(this.dependenciasDeSoporteYFactura).ejecutar(this.aprobador, cambios, this.vista);
  }
}
