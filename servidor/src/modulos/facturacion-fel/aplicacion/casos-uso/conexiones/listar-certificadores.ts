import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { esDeLaEmpresa } from '../../../dominio/conexion.js';
import type { RepositorioDelEmisor } from '../../puertos/repositorio-del-emisor.js';
import type { CampoDeCredencial } from '../../puertos/certificador-fel.js';
import type { CertificadoresDisponibles } from '../../puertos/servicios-de-conexion.js';

export interface CertificadorDto {
  clave: string;
  nombre: string;
  credenciales: readonly CampoDeCredencial[];
  aprobadoParaOperacion: boolean;
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  certificadores: CertificadoresDisponibles;
  emisor: Pick<RepositorioDelEmisor, 'obtener'>;
}

export class ListarCertificadores {
  constructor(private readonly dependencias: Dependencias) {}

  /** Solo los que la empresa puede usar: el simulador es de las de práctica, y estas no usan otro. */
  async ejecutar(operador: Operador): Promise<CertificadorDto[]> {
    const { unidadDeTrabajo, certificadores, emisor } = this.dependencias;
    const habilitados = await certificadores.habilitados(operador);
    const datos = await unidadDeTrabajo.ejecutar(operador, () => emisor.obtener());
    const esDePractica = datos?.esDePractica ?? false;
    const suyos = habilitados.filter(({ clave }) => esDeLaEmpresa(clave, esDePractica));
    return suyos.map(({ clave, nombre, credenciales, capacidades }) => ({
      clave,
      nombre,
      credenciales,
      aprobadoParaOperacion: capacidades.aprobadoParaOperacion,
    }));
  }
}
