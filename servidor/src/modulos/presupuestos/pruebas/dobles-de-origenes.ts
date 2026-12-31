import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { CatalogoDeOrigenes, CuentaDelCatalogo } from '../aplicacion/puertos/catalogo-de-origenes.js';
import type { OrigenesLigados, RepositorioOrigenes } from '../aplicacion/puertos/repositorio-origenes.js';
import type { ConceptoDeOrigenDto } from '../aplicacion/dto/origenes.dto.js';
import type { Rubro } from '../dominio/rubro.js';

export class OrigenesEnMemoria implements RepositorioOrigenes {
  private readonly porRubro = new Map<string, OrigenesLigados>();

  async deRubro(rubroId: string): Promise<OrigenesLigados> {
    return this.porRubro.get(rubroId) ?? { cuentaIds: [], conceptoIds: [] };
  }

  async reemplazar(rubro: Rubro, origenes: OrigenesLigados): Promise<void> {
    this.porRubro.set(rubro.id.valor, origenes);
  }
}

export class CatalogoDeOrigenesEnMemoria implements CatalogoDeOrigenes {
  cuentas: CuentaDelCatalogo[] = [];
  conceptos: ConceptoDeOrigenDto[] = [];

  async cuentasElegibles() {
    return this.cuentas.filter((cuenta) => cuenta.tipo === 'resultados' && cuenta.esDeDetalle && cuenta.activo);
  }

  async conceptosElegibles() {
    return this.conceptos;
  }

  async cuentasPorId(ids: readonly string[]) {
    return this.cuentas.filter((cuenta) => ids.includes(cuenta.id));
  }

  async conceptosPorId(ids: readonly string[]) {
    return this.conceptos.filter((concepto) => ids.includes(concepto.id));
  }
}

export class ModulosDeLaCuentaDePrueba implements ModulosActivosDeLaCuenta {
  constructor(public activos: string[] = ['contabilidad', 'libro-de-compras']) {}

  async activosPara(): Promise<ReadonlySet<string>> {
    return new Set(this.activos);
  }
}
