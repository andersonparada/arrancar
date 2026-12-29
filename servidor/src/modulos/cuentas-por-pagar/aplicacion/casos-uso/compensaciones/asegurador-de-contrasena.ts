import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PagoDeCompensacion } from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { bloquear } from '../acciones/dependencias-de-acciones.js';
import type { DependenciasDePagarConCompensacion } from './dependencias-de-compensacion.js';

/**
 * Todo pago exige que sus cargos estén en una contraseña (§5.1). Los que ya están usan la suya; con los demás se crea una.
 * Bloquea en el orden de todo el módulo (contraseñas y después cargos, cada grupo en orden de id) antes de crear nada.
 */
export class AseguradorDeContrasena {
  constructor(private readonly dependencias: DependenciasDePagarConCompensacion) {}

  /** @returns el id de la contraseña creada, o `null` si no hizo falta. */
  async asegurar(operador: Operador, pedido: PagoDeCompensacion): Promise<string | null> {
    const ids = pedido.lineas.map(({ cargoId }) => cargoId).sort();
    await this.bloquear(ids);
    const sueltos = await this.sueltos(ids);
    if (sueltos.length === 0) return null;
    const { id } = await this.dependencias.crearContrasena.ejecutar(operador, {
      proveedorId: pedido.proveedorId,
      fecha: pedido.fecha,
      fechaDePago: pedido.fecha,
      observaciones: `Creada por la compensación ${pedido.numero}`,
      documentos: sueltos,
    });
    return id;
  }

  private async bloquear(ids: readonly string[]): Promise<void> {
    const { consultas, contrasenas, documentos } = this.dependencias;
    const vigentes = new Set<string>();
    for (const id of ids) {
      const contrasena = (await consultas.buscar(id))?.contrasena;
      if (contrasena) vigentes.add(contrasena.id);
    }
    for (const id of [...vigentes].sort()) await contrasenas.bloquear(id);
    for (const id of ids) await bloquear(documentos, id);
  }

  private async sueltos(ids: readonly string[]): Promise<string[]> {
    const sueltos: string[] = [];
    for (const id of ids) {
      if (!(await this.dependencias.consultas.buscar(id))?.contrasena) sueltos.push(id);
    }
    return sueltos;
  }
}
