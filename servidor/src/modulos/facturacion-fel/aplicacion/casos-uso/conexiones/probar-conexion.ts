import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CifradorDeSecretos } from '../../../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import { ConexionNoDisponible, exigirEstado, PRUEBA_CORRECTA } from '../../../dominio/conexion.js';
import { descifrarCredenciales, exigirConexion, huellaDeCredenciales } from '../../acceso-de-la-conexion.js';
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

interface PruebaHecha {
  conexionId: string;
  huella: string;
  resultado: ResultadoDeLaPrueba;
}

export class ProbarConexion {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * La llamada al certificador va fuera de toda transacción.
   * @throws ConexionNoDisponible si la conexión o sus credenciales cambiaron durante la llamada.
   */
  async ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<ResultadoDeLaPrueba> {
    const { certificador, acceso, huella } = await this.preparar(operador, conexionId);
    const resultado = await certificador.probarConexion(acceso);
    await this.anotar(operador, { conexionId, huella, resultado });
    return resultado;
  }

  private async preparar(operador: Operador, conexionId: string) {
    const { unidadDeTrabajo, repositorio, certificadores, cifrador, nit } = this.dependencias;
    const tiempoMaximoMs = (await certificadores.segundosDeEspera(operador)) * 1000;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conexion = await this.exigirProbable(conexionId);
      const certificador = certificadores.de(conexion.certificador);
      if (!certificador) throw new ConexionNoDisponible('Ese certificador ya no está disponible.');
      const guardadas = await repositorio.credenciales(conexionId);
      const credenciales = descifrarCredenciales(guardadas, { operador, cifrador });
      const nitDelEmisor = (await nit.obtener()) ?? '';
      const acceso = { ambiente: conexion.uso, nitDelEmisor, credenciales, tiempoMaximoMs };
      return { certificador, acceso, huella: huellaDeCredenciales(guardadas) };
    });
  }

  private async exigirProbable(conexionId: string) {
    const conexion = await exigirConexion(this.dependencias.repositorio, conexionId);
    exigirEstado(conexion, ['borrador', 'activa', 'solo_consulta'], 'probar');
    return conexion;
  }

  /** Vuelve a tomar la fila: un resultado de credenciales que ya no son las guardadas se descarta. */
  private anotar(operador: Operador, prueba: PruebaHecha) {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    const { conexionId, huella, resultado } = prueba;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.exigirProbable(conexionId);
      if (huellaDeCredenciales(await repositorio.credenciales(conexionId)) !== huella) {
        throw new ConexionNoDisponible('Las credenciales cambiaron mientras se probaba: pruebe otra vez.');
      }
      const resultadoDeLaPrueba = resultado.correcta ? PRUEBA_CORRECTA : resultado.mensaje;
      await repositorio.cambiar(conexionId, { probadaEn: new Date(), resultadoDeLaPrueba });
    });
  }
}
