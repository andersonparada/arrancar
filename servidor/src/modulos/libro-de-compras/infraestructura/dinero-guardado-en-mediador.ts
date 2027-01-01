import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import '../../core/contratos/planilla-dinero-guardado.contratos.js';
import type {
  EntradaPorCompra,
  GuardadoDeLaEmpresa,
  ReversaDePagoDeCompra,
  RevisionDeSalidaParaCompra,
  SalidaParaCompra,
} from '../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DineroGuardadoDeVentas, PermisosDelOperador } from '../aplicacion/puertos/puertos-del-dinero-guardado.js';

export class DineroGuardadoEnMediador implements DineroGuardadoDeVentas {
  async estadoDe(operador: Operador, fecha: string): Promise<GuardadoDeLaEmpresa | null> {
    const respuestas = await mediador.preguntarATodos(operador, 'cuentas-por-cobrar.guardado_de_la_empresa', { fecha });
    return respuestas[0]?.respuesta ?? null;
  }

  sacar(operador: Operador, pedido: SalidaParaCompra) {
    return mediador.enviar(operador, 'cuentas-por-cobrar.sacar_para_compra', pedido);
  }

  revisarSalida(operador: Operador, pedido: RevisionDeSalidaParaCompra) {
    return mediador.enviar(operador, 'cuentas-por-cobrar.revisar_salida_para_compra', pedido);
  }

  devolver(operador: Operador, pedido: ReversaDePagoDeCompra) {
    return mediador.enviar(operador, 'cuentas-por-cobrar.devolver_de_compra', pedido);
  }

  entrar(operador: Operador, pedido: EntradaPorCompra) {
    return mediador.enviar(operador, 'cuentas-por-cobrar.entrar_de_compra', pedido);
  }

  anularEntrada(operador: Operador, pedido: ReversaDePagoDeCompra) {
    return mediador.enviar(operador, 'cuentas-por-cobrar.anular_entrada_de_compra', pedido);
  }

  async tomarTurno(operador: Operador): Promise<void> {
    await mediador.enviar(operador, 'cuentas-por-cobrar.tomar_dinero_guardado', {});
  }
}

export class PermisosDelOperadorEnCuenta implements PermisosDelOperador {
  async tiene({ usuarioId, cuentaId }: Operador, permiso: string): Promise<boolean> {
    const { roles, directos } = await permisosDeUsuario.enCuenta(usuarioId, cuentaId);
    return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
  }
}
