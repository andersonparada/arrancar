import '../../core/contratos/facturacion-fel-aceptacion.contratos.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { DejarNotaSinEfecto } from '../aplicacion/casos-uso/documentos/dejar-nota-sin-efecto.js';
import { SustituirFacturaRechazada } from '../aplicacion/casos-uso/documentos/sustituir-factura-rechazada.js';
import { RepositorioDeDteEmitidosDrizzle } from '../infraestructura/persistencia/repositorio-de-dte-emitidos.drizzle.js';
import type { dependenciasDeDocumentos } from './documentos.js';

/** Lo que Factura electrónica y la cartera piden al libro sobre lo que la SAT aceptó o rechazó (FEL-C13). */
export function atenderAceptacionDeLaSat(dependencias: ReturnType<typeof dependenciasDeDocumentos>): void {
  const sustituir = new SustituirFacturaRechazada(dependencias);
  mediador.atender('libro-de-ventas', 'libro-de-ventas.sustituir_documento', (datos, operador) =>
    sustituir.ejecutar(operador, datos),
  );
  const sinEfecto = new DejarNotaSinEfecto(dependencias);
  mediador.atender('libro-de-ventas', 'libro-de-ventas.dejar_nota_sin_efecto', (datos, operador) =>
    sinEfecto.ejecutar(operador, datos),
  );
  const filas = new RepositorioDeDteEmitidosDrizzle();
  mediador.responder('libro-de-ventas', 'facturacion-fel.dte_vistos_por_la_sat', ({ autorizaciones }, operador) =>
    dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const vistos = [];
      for (const autorizacion of autorizaciones) {
        const fila = (await filas.buscarPorAutorizacion(autorizacion))?.instantanea();
        if (fila) {
          const { serie, numero, estadoSat } = fila;
          vistos.push({ autorizacion, serie: serie ?? '', numero, estado: estadoSat });
        }
      }
      return vistos;
    }),
  );
}
