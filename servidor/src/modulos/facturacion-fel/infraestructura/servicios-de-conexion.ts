import { eq, sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deLaTransaccion } from '../../core/base-datos/columnas.js';
import { bd } from '../../core/base-datos/conexion.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { empresas } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuariosSinTransaccion, verificadorDeCredencial } from '../../core/identidad/contexto.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { EmpresasDeLaInstalacion } from '../aplicacion/almacen-de-credenciales.js';
import type { CertificadorFel } from '../aplicacion/puertos/certificador-fel.js';
import type {
  CertificadoresDisponibles,
  ConfirmacionDeContrasena,
  NitDeLaEmpresa,
} from '../aplicacion/puertos/servicios-de-conexion.js';

export class CertificadoresDeLaInstalacion implements CertificadoresDisponibles {
  constructor(private readonly programados: ReadonlyMap<string, CertificadorFel>) {}

  async habilitados(operador: Operador): Promise<CertificadorFel[]> {
    const claves = await configuracion.lector.obtener<string[]>('facturacion-fel.certificadores.habilitados', operador);
    return claves.flatMap((clave) => this.programados.get(clave) ?? []);
  }

  de(clave: string): CertificadorFel | null {
    return this.programados.get(clave) ?? null;
  }

  segundosDeEspera(operador: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('facturacion-fel.envio.segundos_de_espera', operador);
  }
}

/** La misma verificación con freno de intentos que usa la autorización de una segunda persona. */
export class ConfirmacionDeContrasenaPropia implements ConfirmacionDeContrasena {
  async confirmar({ usuarioId, empresaId }: Operador, contrasena: string): Promise<void> {
    const usuario = await usuariosSinTransaccion.buscar(Identificador.desde(usuarioId));
    await verificadorDeCredencial.verificar({
      usuario: usuario?.instantanea().nombreDeUsuario.valor ?? '',
      contrasena,
      claveDeLimite: 'facturacion-fel.credenciales',
      empresaId,
      solicitanteId: usuarioId,
      perteneceALaEmpresa: () => Promise.resolve(true),
    });
  }
}

export class NitDeLaEmpresaDrizzle implements NitDeLaEmpresa {
  async obtener(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nit: empresas.nit })
      .from(empresas)
      .where(eq(empresas.id, sql`${deLaTransaccion.empresa()}`));
    return fila?.nit ?? null;
  }
}

/** Todas, también las de otras cuentas: la función de core es la que soporte ya usa. */
export class EmpresasDeLaInstalacionDrizzle implements EmpresasDeLaInstalacion {
  async todas() {
    const { rows } = await bd.execute<{ id: string; cuenta_id: string }>(
      sql`select id, cuenta_id from core.todas_las_empresas()`,
    );
    return rows.map((fila) => ({ empresaId: fila.id, cuentaId: fila.cuenta_id }));
  }
}
