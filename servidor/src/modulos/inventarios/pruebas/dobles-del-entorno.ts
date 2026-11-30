import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  BodegasEnConteo,
  CargaInicial,
  LectorDeTransito,
  LectorDelMetodoInicial,
  LibroDeComprasActivo,
  MesesCerrados,
} from '../aplicacion/puertos/entorno-del-kardex.js';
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

export class TransitoFijo implements LectorDeTransito {
  constructor(public activo = false) {}

  async conTransito(): Promise<boolean> {
    return this.activo;
  }
}

/** Las bodegas que están en inventario físico con bloqueo: la prueba dice cuáles. */
export class BodegasEnConteoFijas implements BodegasEnConteo {
  readonly bloqueadas = new Set<string>();

  async exigirLibre(bodegaId: string): Promise<void> {
    if (this.bloqueadas.has(bodegaId)) throw new BodegaEnConteo();
  }
}
