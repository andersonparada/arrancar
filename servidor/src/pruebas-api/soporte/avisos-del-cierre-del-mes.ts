import { dependenciasCompartidas } from '../../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import type { CuentaDePrueba } from './escenarios.js';
import { operadorDeLaCuenta } from './ordenes-de-bancos.js';

/** Cuántas compras de ganado sin factura avisa Ganadería cuando Contabilidad pregunta antes de cerrar un mes. */
export async function avisadasEnElCierre(cuenta: CuentaDePrueba, mes: { desde: string; hasta: string }) {
  const operador = await operadorDeLaCuenta(cuenta);
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'contabilidad.revisar_cierre', { ...mes, fechaDeInicio: mes.desde }),
  );
  return respuestas.find(({ modulo }) => modulo === 'ganaderia')!.respuesta[0]!.cantidad;
}
