import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { SuperficieDeReparto, SuperficieUtilDeLaFinca } from '../aplicacion/puertos/repartos.js';
import { textoACentesimas } from '../dominio/superficie.js';

/** Le pregunta a Parcelas, por el mediador, cuánta tierra cultivable tenía la finca en la fecha (§5.12). */
export class SuperficieUtilDeLaFincaEnMediador implements SuperficieUtilDeLaFinca {
  async consultar(operador: Operador, entrada: { localidadId: string; fecha: string }): Promise<SuperficieDeReparto> {
    const respuesta = await mediador.enviar(operador, 'parcelas.superficie_cultivable_de_la_finca', entrada);
    return { centesimas: textoACentesimas(respuesta.superficieM2), avisos: respuesta.avisos };
  }
}
