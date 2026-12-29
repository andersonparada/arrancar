import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { esperaReanudar } from '../../../dominio/solicitud/bandeja.js';
import { ConexionDetenida, SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  despertador: DespertadorDelEnvio;
}

/** No cambia qué se hará: solo que no espere. El motor sigue consultando antes de repetir. */
export class ReintentarSolicitud {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { solicitudId }: { solicitudId: string }): Promise<void> {
    const { unidadDeTrabajo, bandeja, despertador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fila = await bandeja.buscar(solicitudId);
      if (fila && esperaReanudar(fila)) throw new ConexionDetenida();
      if (!(await bandeja.apurar(solicitudId))) throw new SolicitudYaResuelta();
      despertador.despertar();
    });
  }
}
