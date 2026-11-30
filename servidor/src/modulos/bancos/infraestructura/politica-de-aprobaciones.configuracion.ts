import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeAprobaciones } from '../aplicacion/puertos/politica-de-aprobaciones.js';
import type { ReglasDeAprobacion } from '../dominio/aprobaciones/evaluador-de-aprobacion.js';
import { NivelesDeAprobacion } from '../dominio/aprobaciones/niveles-de-aprobacion.js';
import type { AcumularPor } from '../dominio/aprobaciones/periodo-de-acumulado.js';
import { aCentavos } from '../dominio/centavos.js';

interface NivelGuardado {
  desde: string;
  aprobadores: 1 | 2;
}

/** Lo dicen las variables `bancos.aprobaciones.*` de la empresa (o de la instalación). */
export class PoliticaDeAprobacionesEnConfiguracion implements PoliticaDeAprobaciones {
  async reglas({ cuentaId, empresaId }: Operador): Promise<ReglasDeAprobacion> {
    const leer = <T>(nombre: string) =>
      configuracion.lector.obtener<T>(`bancos.aprobaciones.${nombre}`, { cuentaId, empresaId });
    const [cheques, notasDeDebito, transferencias, niveles, acumularPor] = await Promise.all([
      leer<boolean>('cheques'),
      leer<boolean>('notas_de_debito'),
      leer<boolean>('transferencias'),
      leer<NivelGuardado[]>('niveles'),
      leer<AcumularPor>('acumular_por'),
    ]);
    const centavos = niveles.map(({ desde, aprobadores }) => ({ desdeCentavos: aCentavos(desde), aprobadores }));
    return { cheques, notasDeDebito, transferencias, acumularPor, niveles: NivelesDeAprobacion.desde(centavos) };
  }

  diasSinReferencia({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('bancos.aprobaciones.dias_sin_referencia', { cuentaId, empresaId });
  }
}
