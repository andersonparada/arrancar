import { AnularDocumento, type GuardiaDeAnulacion } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import { RegistrarCostoAdicional } from '../aplicacion/casos-uso/costos-adicionales/registrar-costo-adicional.js';
import type { DependenciasDeRecepciones } from '../aplicacion/casos-uso/recepciones/dependencias-de-recepciones.js';
import { AjusteDeUnaLiga } from '../dominio/errores-de-ligas.js';
import { CostoAdicionalConRebajas } from '../dominio/errores-de-notas.js';
import { CostosAdicionalesControlador } from '../http/costos-adicionales.controlador.js';
import { rutasCostosAdicionales } from '../http/costos-adicionales.rutas.js';
import { dependenciasDeRecepciones } from './recepciones.js';

/** Un costo adicional que ya rebajó una nota, o que es la diferencia de precio de una liga, no se anula así. */
const sinRebajasDelFlete =
  ({ saldosParaNotas, ligas }: DependenciasDeRecepciones): GuardiaDeAnulacion =>
  async (documento) => {
    if (await ligas.esDocumentoDeAjuste(documento.id)) throw new AjusteDeUnaLiga();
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
