import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  PoliticaDeDescuentosDelFiniquito,
  PoliticasDeDescuentosDelFiniquito,
} from '../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';
import { reglasDeEmbargoDe } from './embargos-en-configuracion.js';

/** Lee de la configuración (empresa, instalación o predeterminado) cómo el finiquito trata los descuentos programados. */
export class PoliticasDeDescuentosDelFiniquitoEnConfiguracion implements PoliticasDeDescuentosDelFiniquito {
  async leer({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaDeDescuentosDelFiniquito> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.${clave}`, destino);
    return {
      saldoDeAnticipos:
        await leer<PoliticaDeDescuentosDelFiniquito['saldoDeAnticipos']>('finiquito.saldo_de_anticipos'),
      anticipoContraAguinaldoYBono14: await leer<PoliticaDeDescuentosDelFiniquito['anticipoContraAguinaldoYBono14']>(
        'finiquito.anticipo_contra_aguinaldo_y_bono14',
      ),
      limiteDeVoluntariosPct: await leer<number | null>('finiquito.limite_de_voluntarios_pct'),
      diasParaSalarioEquivalente: await leer<number>('embargos.dias_para_salario_equivalente'),
      embargos: await reglasDeEmbargoDe(destino),
    };
  }

  async alTerminarLaRelacion({ cuentaId, empresaId }: ContextoEmpresa): Promise<'conservar' | 'terminar'> {
    return configuracion.lector.obtener<'conservar' | 'terminar'>('planilla.embargos.al_terminar_la_relacion', {
      cuentaId,
      empresaId,
    });
  }
}
