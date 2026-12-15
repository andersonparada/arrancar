import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  BodegasEnConteo,
  CargaInicial,
  LectorDeTransito,
  LectorDelMetodoInicial,
  LibroDeComprasActivo,
  MesesCerrados,
  PoliticasDeObra,
} from '../aplicacion/puertos/entorno-del-kardex.js';
import type {
  ActivoDeUnaSalida,
  ActivosFijosDeInventarios,
} from '../aplicacion/puertos/activos-fijos-de-inventarios.js';
import { BodegaEnConteo } from '../dominio/errores-de-conteo.js';
import type { MetodoDeCosteo } from '../dominio/costeo/tipos.js';

/** La carga inicial de una empresa: con o sin fecha de inicio. */
export class CargaInicialFija implements CargaInicial {
  cerrada = false;

  constructor(public fechaDeInicio: string | null = null) {}

  async obtener(_operador: Operador) {
    return { fechaDeInicio: this.fechaDeInicio, cerrada: this.cerrada };
  }
}

export class MesesCerradosFijos implements MesesCerrados {
  constructor(public cerrados: string[] = []) {}

  async estaCerrado(periodo: string): Promise<boolean> {
    return this.cerrados.some((cerrado) => cerrado >= periodo);
  }

  async cerradosDesde(periodo: string): Promise<string[]> {
    return this.cerrados.filter((cerrado) => cerrado >= periodo).sort();
  }

  async hayAlguno(): Promise<boolean> {
    return this.cerrados.length > 0;
  }

  async hayAlgunoSinCandado(): Promise<boolean> {
    return this.hayAlguno();
  }
}

export class MetodoInicialFijo implements LectorDelMetodoInicial {
  constructor(public metodo: MetodoDeCosteo = 'promedio_ponderado') {}

  async paraEmpresa(): Promise<MetodoDeCosteo> {
    return this.metodo;
  }
}

/** Si Libro de compras está activo: la prueba lo cambia (por omisión sí, como casi todas las cuentas). */
export class LibroDeComprasFijo implements LibroDeComprasActivo {
  constructor(public activo = true) {}

  async estaActivo(): Promise<boolean> {
    return this.activo;
  }
}

/** Las políticas de la salida a obra (U-6): la prueba las cambia; por omisión las dos encendidas. */
export class PoliticasDeObraFijas implements PoliticasDeObra {
  exigirUso = true;
  avisarSinDocumento = true;

  async exigeUsoDeLaObra(): Promise<boolean> {
    return this.exigirUso;
  }

  async avisaEntradasSinDocumento(): Promise<boolean> {
    return this.avisarSinDocumento;
  }
}

export class TransitoFijo implements LectorDeTransito {
  constructor(public activo = false) {}

  async conTransito(): Promise<boolean> {
    return this.activo;
  }
}

/**
 * Activos fijos en memoria (INV-AF, AFI-9): la prueba dice si está activo, qué activos existen, el umbral y lo que
 * recibió. Por omisión está apagado, como una cuenta que no lo contrató.
 */
export class ActivosFijosFijos implements ActivosFijosDeInventarios {
  activo = false;
  umbral: number | null = null;
  readonly activos = new Map<string, ActivoDeUnaSalida>();
  readonly costosRecibidos: CostoRecibido[] = [];
  readonly avisosDeAnulacion: { documentoId: string; activoId: string }[] = [];
  /** Si se pone, el aviso de anulación lo lanza (el activo ya se puso en uso). */
  falloAlAnular: Error | null = null;

  async estaActivo(): Promise<boolean> {
    return this.activo;
  }

  async obtenerActivo(_operador: Operador, activoId: string): Promise<ActivoDeUnaSalida | null> {
    return this.activos.get(activoId) ?? null;
  }

  async recibirCosto(_operador: Operador, datos: CostoRecibido): Promise<void> {
    this.costosRecibidos.push(datos);
  }

  async avisarSalidaPorAnular(_operador: Operador, datos: { documentoId: string; activoId: string }): Promise<void> {
    if (this.falloAlAnular) throw this.falloAlAnular;
    this.avisosDeAnulacion.push(datos);
  }

  async umbralDeCapitalizacion(): Promise<number | null> {
    return this.activo ? this.umbral : null;
  }
}

interface CostoRecibido {
  activoId: string;
  documentoDeInventarioId: string;
  fecha: string;
  montoCentavos: number;
  claseDeCosto?: 'construccion' | 'adquisicion';
}

/** Las bodegas que están en inventario físico con bloqueo: la prueba dice cuáles. */
export class BodegasEnConteoFijas implements BodegasEnConteo {
  readonly bloqueadas = new Set<string>();

  async exigirLibre(bodegaId: string): Promise<void> {
    if (this.bloqueadas.has(bodegaId)) throw new BodegaEnConteo();
  }
}
