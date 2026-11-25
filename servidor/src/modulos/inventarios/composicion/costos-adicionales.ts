import { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import { RegistrarCostoAdicional } from '../aplicacion/casos-uso/costos-adicionales/registrar-costo-adicional.js';
import { CostosAdicionalesControlador } from '../http/costos-adicionales.controlador.js';
import { rutasCostosAdicionales } from '../http/costos-adicionales.rutas.js';
import { dependenciasDeRecepciones } from './recepciones.js';

/** Raíz de composición de los costos adicionales (flete, DAI): registrar y anular. */
export function rutasDeCostosAdicionales() {
  const dependencias = dependenciasDeRecepciones();
  return rutasCostosAdicionales(
    new CostosAdicionalesControlador({
      registrar: new RegistrarCostoAdicional(dependencias),
      anular: new AnularDocumento(dependencias, 'costo_adicional'),
    }),
  );
}
