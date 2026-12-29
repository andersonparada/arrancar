import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CampoDeCredencial } from '../../puertos/certificador-fel.js';
import type { CertificadoresDisponibles } from '../../puertos/servicios-de-conexion.js';

export interface CertificadorDto {
  clave: string;
  nombre: string;
  credenciales: readonly CampoDeCredencial[];
  aprobadoParaOperacion: boolean;
}

export class ListarCertificadores {
  constructor(private readonly certificadores: CertificadoresDisponibles) {}

  async ejecutar(operador: Operador): Promise<CertificadorDto[]> {
    const habilitados = await this.certificadores.habilitados(operador);
    return habilitados.map(({ clave, nombre, credenciales, capacidades }) => ({
      clave,
      nombre,
      credenciales,
      aprobadoParaOperacion: capacidades.aprobadoParaOperacion,
    }));
  }
}
