import { AnularDocumento, type GuardiaDeAnulacion } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import { RegistrarCostoAdicional } from '../aplicacion/casos-uso/costos-adicionales/registrar-costo-adicional.js';
import type { DependenciasDeRecepciones } from '../aplicacion/casos-uso/recepciones/dependencias-de-recepciones.js';
import { CostoAdicionalConRebajas } from '../dominio/errores-de-notas.js';
import { CostosAdicionalesControlador } from '../http/costos-adicionales.controlador.js';
import { rutasCostosAdicionales } from '../http/costos-adicionales.rutas.js';
import { dependenciasDeRecepciones } from './recepciones.js';

/** Un costo adicional cuyo flete ya rebajó una nota no se anula: primero se anula la rebaja. */
const sinRebajasDelFlete =
  ({ saldosParaNotas }: DependenciasDeRecepciones): GuardiaDeAnulacion =>
  async (documento) => {
    const numeros = await saldosParaNotas.rebajasDelCostoAdicional(documento.id);
    if (numeros.length > 0) throw new CostoAdicionalConRebajas(numeros);
  };

/** Raíz de composición de los costos adicionales (flete, DAI): registrar y anular. */
export function rutasDeCostosAdicionales() {
  const dependencias = dependenciasDeRecepciones();
  return rutasCostosAdicionales(
    new CostosAdicionalesControlador({
      registrar: new RegistrarCostoAdicional(dependencias),
      anular: new AnularDocumento(dependencias, 'costo_adicional', sinRebajasDelFlete(dependencias)),
    }),
  );
}
