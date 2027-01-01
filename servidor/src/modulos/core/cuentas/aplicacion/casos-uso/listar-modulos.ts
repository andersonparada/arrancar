import { Identificador } from '../../../compartido/dominio/identificador.js';
import type { EstadoDeModuloDto } from '../dto/cuenta.dto.js';
import type { CatalogoDeModulos } from '../puertos/catalogo-de-modulos.js';
import type { RepositorioCuentas } from '../puertos/repositorio-cuentas.js';

interface Dependencias {
  repositorio: RepositorioCuentas;
  catalogo: CatalogoDeModulos;
}

/** El catálogo con el estado de cada módulo en la cuenta; sin cuenta, solo los esenciales están activos. */
export class ListarModulos {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(cuentaId?: string): Promise<EstadoDeModuloDto[]> {
    const { repositorio, catalogo } = this.dependencias;
    const contratados = cuentaId ? await repositorio.modulosContratados(Identificador.desde(cuentaId)) : [];
    const estados = catalogo.estados(catalogo.activos(contratados));
    if (!cuentaId) return estados;
    const conAvisos: EstadoDeModuloDto[] = [];
    for (const estado of estados) conAvisos.push(await this.conLosAvisosDeLaCuenta(estado, cuentaId));
    return conAvisos;
  }

  private async conLosAvisosDeLaCuenta(estado: EstadoDeModuloDto, cuentaId: string): Promise<EstadoDeModuloDto> {
    if (!estado.activo) return estado;
    const avisos = await this.dependencias.catalogo.avisosDeDatosAlDesactivar(estado.clave, cuentaId);
    if (!avisos.length) return estado;
    const fijo = estado.avisoAlDesactivar ? [estado.avisoAlDesactivar] : [];
    return { ...estado, avisoAlDesactivar: [...avisos, ...fijo].join(' ') };
  }
}
