import { DesmarcarCuota } from '../aplicacion/casos-uso/cuotas/desmarcar-cuota.js';
import { ListarCuotas } from '../aplicacion/casos-uso/cuotas/listar-cuotas.js';
import { MarcarCuota } from '../aplicacion/casos-uso/cuotas/marcar-cuota.js';
import { OmitirCuota } from '../aplicacion/casos-uso/cuotas/omitir-cuota.js';
import type { DependenciasDeParcelas } from '../aplicacion/casos-uso/parcelas/dependencias-de-parcelas.js';
import { CuotasControlador } from '../http/cuotas.controlador.js';
import { rutasCuotas } from '../http/cuotas.rutas.js';
import { dependenciasDeContratos } from './contratos.js';

/** Raíz de composición de las cuotas de renta (el calendario de los contratos). */
export function rutasDeCuotas(base: DependenciasDeParcelas) {
  const dependencias = dependenciasDeContratos(base);
  return rutasCuotas(
    new CuotasControlador({
      listar: new ListarCuotas(dependencias),
      marcar: new MarcarCuota(dependencias),
      desmarcar: new DesmarcarCuota(dependencias),
      omitir: new OmitirCuota(dependencias),
    }),
  );
}
