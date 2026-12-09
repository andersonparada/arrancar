import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  CULTIVOS_INICIALES,
  DESTINOS_INICIALES,
  RUBROS_INICIALES,
  TIPOS_DE_LABOR_INICIALES,
  datosDeCultivoInicial,
} from '../../../dominio/catalogos-iniciales.js';
import { Cultivo } from '../../../dominio/cultivo.js';
import { Destino } from '../../../dominio/destino.js';
import { Rubro } from '../../../dominio/rubro.js';
import { TipoDeLabor } from '../../../dominio/tipo-de-labor.js';
import type { SemillasDeCultivos } from '../../puertos/semillas-de-cultivos.js';

type EmpresaId = Identificador<'Empresa'>;

/**
 * Da a la empresa del operador sus catálogos sugeridos: rubros con sus tipos de labor, destinos y cultivos con sus
 * tiempos y rendimientos. Cada catálogo se siembra una sola vez por empresa (queda una marca); después la empresa
 * manda y nada se vuelve a agregar ni a pisar, ni siquiera si elimina todo el catálogo (§22.11).
 *
 * Corre dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarCatalogosDeCultivos {
  constructor(private readonly semillas: SemillasDeCultivos) {}

  async ejecutar(operador: Operador): Promise<void> {
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    if (await this.semillas.reclamar('rubros')) await this.sembrarRubros(empresaId);
    if (await this.semillas.reclamar('destinos')) await this.sembrarDestinos(empresaId);
    if (await this.semillas.reclamar('cultivos')) await this.sembrarCultivos(empresaId);
  }

  private async sembrarRubros(empresaId: EmpresaId): Promise<void> {
    const rubros = RUBROS_INICIALES.map((nombre, orden) =>
      Rubro.crear(empresaId, { nombre, orden: orden + 1, activo: true }),
    );
    const porNombre = new Map(rubros.map((rubro) => [rubro.instantanea().nombre, rubro.id.valor]));
    const tipos = TIPOS_DE_LABOR_INICIALES.map(({ rubro, ...tipo }) =>
      TipoDeLabor.crear(empresaId, {
        aplicaInsumos: false,
        esCosecha: false,
        esTransformacion: false,
        ...tipo,
        rubroId: porNombre.get(rubro)!,
        activo: true,
      }),
    );
    await this.semillas.sembrarRubros(rubros, tipos);
  }

  private async sembrarDestinos(empresaId: EmpresaId): Promise<void> {
    const destinos = DESTINOS_INICIALES.map((nombre) => Destino.crear(empresaId, { nombre, activo: true }));
    await this.semillas.sembrarDestinos(destinos);
  }

  private async sembrarCultivos(empresaId: EmpresaId): Promise<void> {
    const cultivos = CULTIVOS_INICIALES.map((inicial) => Cultivo.crear(empresaId, datosDeCultivoInicial(inicial)));
    await this.semillas.sembrarCultivos(cultivos);
  }
}
