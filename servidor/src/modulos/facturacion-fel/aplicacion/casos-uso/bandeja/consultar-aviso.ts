import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisoDeFacturas, type AvisoDeFacturas } from '../../../dominio/solicitud/aviso.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: Pick<RepositorioDeBandeja, 'sinCertificar' | 'enRevision'>;
  conexiones: Pick<RepositorioDeConexiones, 'listar'>;
  minutosPendiente: (operador: Operador) => Promise<number>;
}

export class ConsultarAviso {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador): Promise<{ aviso: AvisoDeFacturas | null }> {
    const { unidadDeTrabajo, bandeja, conexiones, minutosPendiente } = this.dependencias;
    const minutos = await minutosPendiente(operador);
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      aviso: avisoDeFacturas({
        conexiones: await conexiones.listar(),
        sinCertificar: await bandeja.sinCertificar(),
        enRevision: await bandeja.enRevision(),
        minutosPendiente: minutos,
        ahora: new Date(),
      }),
    }));
  }
}
