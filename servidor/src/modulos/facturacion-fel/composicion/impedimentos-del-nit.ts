import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';

/** Una conexión activa tiene fijo el NIT con que factura: la empresa no lo cambia mientras exista. */
export function responderImpedimentosDelNit(unidadDeTrabajo: UnidadDeTrabajo): void {
  const repositorio = new RepositorioDeConexionesDrizzle();
  mediador.responder('facturacion-fel', 'empresas.impedimentos_al_cambiar_el_nit', (_datos, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => {
      const activas = (await repositorio.listar()).filter(({ estado }) => ['activa', 'solo_consulta'].includes(estado));
      if (activas.length === 0) return null;
      return `Ciérrelas primero: ${activas.map(({ nombre }) => `«${nombre}»`).join(', ')} factura con el NIT actual.`;
    }),
  );
}
