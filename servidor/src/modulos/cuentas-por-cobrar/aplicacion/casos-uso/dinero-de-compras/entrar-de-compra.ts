import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DineroMovidoPorCompra,
  EntradaPorCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { avisosDelDineroRecibido } from '../../../dominio/conteos/papeles-atrasados.js';
import { EntradaDeValoresRegistrada } from '../../../dominio/entradas/eventos-de-entradas.js';
import { RECURSO_DE_ENTRADAS, type DependenciasDeCompras } from '../../apoyo/compras/dependencias-de-entradas.js';
import { fechaParaMover } from '../../apoyo/compras/fecha-del-dinero.js';
import { exigirPermisoDeSacar } from '../../apoyo/salidas-de-valores/exigir-permiso-de-sacar.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * El proveedor devolvió efectivo de una compra ya pagada: vuelve al dinero guardado (LC-DP-9). Si ese dinero ya se ajustó
 * como sobrante se rechaza: sería ingreso dos veces.
 */
export class EntrarDeCompra extends CasoDeUsoConFuncion<EntradaPorCompra, DineroMovidoPorCompra> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeCompras) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado, MesDeSalidaCerrado, DineroYaAnotadoComoSobrante */
  protected async correr(operador: Operador, pedido: EntradaPorCompra): Promise<DineroMovidoPorCompra> {
    const { permisosDeUsuario, ajustesDeConteo } = this.dependencias;
    await exigirPermisoDeSacar(permisosDeUsuario, operador);
    const avisos = avisosDelDineroRecibido(pedido.fecha, await ajustesDeConteo.desde(pedido.fecha));
    const { fecha, causa } = await fechaParaMover(this.dependencias, operador, pedido);
    const { causaDeHoy: _causa, ...datos } = pedido;
    await this.anotar(operador, { ...datos, fecha });
    return { causa, faltanteAjustado: false, avisos };
  }

  private async anotar(operador: Operador, pedido: EntradaPorCompra): Promise<void> {
    const { entradas, auditoria, publicadorEventos } = this.dependencias;
    const { fecha, montoCentavos: efectivoCentavos, pagoDeCompraId, motivo } = pedido;
    const entrada = { id: crypto.randomUUID(), fecha, efectivoCentavos, pagoDeCompraId, motivo };
    await entradas.agregar(entrada);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_ENTRADAS, registroId: entrada.id, accion: 'crear', anterior: entrada },
    });
    const { id: entradaId, motivo: _motivo, ...datos } = entrada;
    await publicadorEventos.publicar([
      new EntradaDeValoresRegistrada({ ...datos, entradaId, empresaId: operador.empresaId }),
    ]);
  }
}
