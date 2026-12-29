import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { AlmacenDeSecretos, ResultadoDelRecifrado } from '../../core/secretos/aplicacion/almacen-de-secretos.js';
import type {
  CifradorDeSecretos,
  SecretoCifrado,
} from '../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import { contextoDeCredencial } from './acceso-de-la-conexion.js';
import type { CredencialGuardada, RepositorioDeConexiones } from './puertos/repositorio-de-conexiones.js';

export interface EmpresasDeLaInstalacion {
  todas(): Promise<Pick<ContextoEmpresa, 'empresaId' | 'cuentaId'>[]>;
}

interface Dependencias {
  empresas: EmpresasDeLaInstalacion;
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: Pick<RepositorioDeConexiones, 'credenciales'> & {
    /**
     * Cambia el cifrado sin tocar quién ni cuándo la escribió, y solo si sigue siendo la leída (`iv` y versión):
     * `false` si alguien guardó otra entre tanto.
     */
    recifrarCredencial(leida: CredencialGuardada, nueva: SecretoCifrado): Promise<boolean>;
  };
}

/** Las credenciales de todas las empresas, para el recifrado al rotar la llave. Cada empresa en su transacción. */
export class AlmacenDeCredenciales implements AlmacenDeSecretos {
  readonly nombre = 'facturacion-fel.credenciales';

  constructor(private readonly dependencias: Dependencias) {}

  async recifrar(cifrador: CifradorDeSecretos): Promise<ResultadoDelRecifrado> {
    const total = { recifrados: 0, faltan: 0 };
    for (const empresa of await this.dependencias.empresas.todas()) {
      const contexto = { ...empresa, usuarioId: '' };
      await this.dependencias.unidadDeTrabajo.ejecutar(contexto, () => this.deLaEmpresa(contexto, cifrador, total));
    }
    return total;
  }

  private async deLaEmpresa(
    { empresaId }: ContextoEmpresa,
    cifrador: CifradorDeSecretos,
    total: { recifrados: number; faltan: number },
  ): Promise<void> {
    const { repositorio } = this.dependencias;
    const viejas = (await repositorio.credenciales()).filter((una) => !cifrador.esVigente(una));
    for (const vieja of viejas) {
      const contexto = contextoDeCredencial(empresaId, vieja.conexionId, vieja.campo);
      try {
        const nueva = cifrador.cifrar(cifrador.descifrar(vieja, contexto), contexto);
        // Si la cambiaron entre tanto, la nueva ya va con la llave vigente: no hay nada que contar.
        if (await repositorio.recifrarCredencial(vieja, nueva)) total.recifrados += 1;
      } catch {
        total.faltan += 1;
      }
    }
  }
}
