import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CifradorDeSecretos } from '../../../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import { ConexionNoDisponible, exigirEstado, PRUEBA_CORRECTA } from '../../../dominio/conexion.js';
import { descifrarCredenciales, exigirConexion } from '../../acceso-de-la-conexion.js';
import type { ResultadoDeLaPrueba } from '../../puertos/certificador-fel.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { CertificadoresDisponibles, NitDeLaEmpresa } from '../../puertos/servicios-de-conexion.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeConexiones;
  certificadores: CertificadoresDisponibles;
  cifrador: CifradorDeSecretos;
  nit: NitDeLaEmpresa;
}

export class ProbarConexion {
  constructor(private readonly dependencias: Dependencias) {}

  /** La llamada al certificador va fuera de toda transacción. */
  async ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<ResultadoDeLaPrueba> {
    const { certificador, acceso } = await this.preparar(operador, conexionId);
    const resultado = await certificador.probarConexion(acceso);
    await this.anotar(operador, conexionId, resultado);
    return resultado;
  }

  private async preparar(operador: Operador, conexionId: string) {
    const { unidadDeTrabajo, repositorio, certificadores, cifrador, nit } = this.dependencias;
    const tiempoMaximoMs = (await certificadores.segundosDeEspera(operador)) * 1000;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conexion = await exigirConexion(repositorio, conexionId);
      exigirEstado(conexion, ['borrador', 'activa', 'solo_consulta'], 'probar');
      const certificador = certificadores.de(conexion.certificador);
      if (!certificador) throw new ConexionNoDisponible('Ese certificador ya no está disponible.');
      const credenciales = descifrarCredenciales(await repositorio.credenciales(conexionId), { operador, cifrador });
      const nitDelEmisor = (await nit.obtener()) ?? '';
      return { certificador, acceso: { ambiente: conexion.uso, nitDelEmisor, credenciales, tiempoMaximoMs } };
    });
  }

  private anotar(operador: Operador, conexionId: string, { correcta, mensaje }: ResultadoDeLaPrueba) {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    const resultadoDeLaPrueba = correcta ? PRUEBA_CORRECTA : mensaje;
    return unidadDeTrabajo.ejecutar(operador, () =>
      repositorio.cambiar(conexionId, { probadaEn: new Date(), resultadoDeLaPrueba }),
    );
  }
}
