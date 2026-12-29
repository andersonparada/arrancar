import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CifradorDeSecretos } from '../../../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import { CredencialesNoValidas, exigirEstado, type Conexion } from '../../../dominio/conexion.js';
import { exigirQueNoSeaSoporte } from '../../../dominio/solicitud/resolver.js';
import { contextoDeCredencial, exigirConexion } from '../../acceso-de-la-conexion.js';
import type {
  AvisoDeCredencial,
  CertificadoresDisponibles,
  ConfirmacionDeContrasena,
} from '../../puertos/servicios-de-conexion.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

export interface CambioDeCredenciales {
  conexionId: string;
  /** La de quien lo pide. */
  contrasena: string;
  /** Solo los campos que se escriben; los demás quedan como están. */
  credenciales: Readonly<Record<string, string>>;
}

type Dependencias = DependenciasDeConexion & {
  certificadores: CertificadoresDisponibles;
  confirmacion: ConfirmacionDeContrasena;
  aviso: AvisoDeCredencial;
  cifrador: CifradorDeSecretos;
};

export class GuardarCredenciales {
  constructor(private readonly dependencias: Dependencias) {}

  /** Cambiar una credencial obliga a probar otra vez. Se audita qué campos, nunca sus valores. */
  async ejecutar(operador: Operador, cambio: CambioDeCredenciales): Promise<void> {
    const { unidadDeTrabajo, repositorio, confirmacion, aviso, auditoria } = this.dependencias;
    await confirmacion.confirmar(operador, cambio.contrasena);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const conexion = await exigirConexion(repositorio, cambio.conexionId);
      exigirQueNoSeaSoporte(operador, conexion);
      exigirEstado(conexion, ['borrador', 'activa', 'solo_consulta'], 'cambiar');
      const campos = this.camposValidos(conexion, cambio.credenciales);
      for (const campo of campos) await this.guardar(operador, conexion, [campo, cambio.credenciales[campo]!]);
      // La que se detuvo por la credencial vuelve a enviar con la nueva.
      const destrabar =
        conexion.motivoDeDetencion === 'credencial' ? { detenidaEn: null, motivoDeDetencion: null } : {};
      await repositorio.cambiar(conexion.id, { probadaEn: null, resultadoDeLaPrueba: null, ...destrabar });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexion.id,
        accion: 'configurar',
        anterior: { credencialesCambiadas: campos },
      });
      await aviso.avisar(operador, conexion);
    });
  }

  private camposValidos(conexion: Conexion, escritas: Readonly<Record<string, string>>): string[] {
    const certificador = this.dependencias.certificadores.de(conexion.certificador);
    const admitidos = certificador?.credenciales.map((una) => una.campo) ?? [];
    const campos = Object.keys(escritas);
    if (campos.length === 0 || campos.some((campo) => !admitidos.includes(campo))) {
      throw new CredencialesNoValidas('Escriba los datos que pide este certificador.');
    }
    return campos;
  }

  private guardar(operador: Operador, { id }: Conexion, [campo, valor]: [string, string]): Promise<void> {
    const { cifrador, repositorio } = this.dependencias;
    const secreto = cifrador.cifrar(valor, contextoDeCredencial(operador.empresaId, id, campo));
    return repositorio.guardarCredencial(id, { ...secreto, campo });
  }
}
