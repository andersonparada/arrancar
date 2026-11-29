import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AbrirDisputa } from '../aplicacion/casos-uso/disputas/abrir-disputa.js';
import { CerrarDisputa } from '../aplicacion/casos-uso/disputas/cerrar-disputa.js';
import { DisputasControlador } from '../http/disputas.controlador.js';
import { rutasDeDisputas } from '../http/disputas.rutas.js';
import { RepositorioDeDisputasDrizzle } from '../infraestructura/persistencia/repositorio-de-disputas.drizzle.js';
import { dependenciasDeDocumentos } from './documentos.js';

/**
 * Raíz de composición de las disputas de anulación: las rutas del libro y las órdenes `abrir_disputa` y `cerrar_disputa`
 * que mandan los destinos (corren en su transacción; el permiso lo exigió la ruta del destino).
 */
export function rutasDeDisputasComponidas() {
  const base = dependenciasDeDocumentos();
  const dependencias = {
    unidadDeTrabajo: base.unidadDeTrabajo,
    publicadorEventos: base.publicadorEventos,
    auditoria: base.auditoria,
    reloj: base.reloj,
    documentos: base.guardados,
    disputas: new RepositorioDeDisputasDrizzle(),
  };
  const abrir = new AbrirDisputa(dependencias);
  const cerrar = new CerrarDisputa(dependencias);
  mediador.atender('libro-de-compras', 'libro-de-compras.abrir_disputa', (datos, operador) =>
    abrir.ejecutar(operador, datos),
  );
  mediador.atender('libro-de-compras', 'libro-de-compras.cerrar_disputa', (datos, operador) =>
    cerrar.ejecutar(operador, datos),
  );
  return rutasDeDisputas(new DisputasControlador({ abrir, cerrar }));
}
