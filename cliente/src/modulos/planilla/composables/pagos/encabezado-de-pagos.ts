import { VENTANAS_PLANILLA } from '../../textos';

const { pagos } = VENTANAS_PLANILLA;

/** El título y la descripción de la pantalla; `conRetiros`: la empresa puede retirar o tiene retiros guardados. */
export function encabezadoDePagos(conRetiros: boolean): { titulo: string; descripcion: string } {
  return conRetiros
    ? { titulo: pagos.titulo, descripcion: pagos.descripcion }
    : { titulo: pagos.tituloSinRetiros, descripcion: pagos.descripcionSinRetiros };
}
