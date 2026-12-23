import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  CATALOGOS_DE_GANADO,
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

/** Un destino, labor o rubro de ganado nace activo solo si la cuenta lleva Ganadería. */
const naceActivo = (nombre: string, deGanado: readonly string[], conGanado: boolean) =>
  conGanado || !deGanado.includes(nombre);

/**
 * Da a la empresa del operador sus catálogos sugeridos: rubros con sus tipos de labor, destinos y cultivos con sus
 * tiempos y rendimientos. Cada catálogo se siembra una sola vez por empresa (queda una marca); después la empresa
 * manda y nada se vuelve a agregar ni a pisar, ni siquiera si elimina todo el catálogo (§22.11).
 *
 * Sin Ganadería, lo del silo y el forraje nace inactivo; la primera vez que se ve la cuenta con Ganadería se activa lo
 * que nadie ha editado (MOD-VIS-2), con su rastro de reactivación en la auditoría. Apagar Ganadería no inactiva nada.
 *
 * Corre dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarCatalogosDeCultivos {
  constructor(
    private readonly semillas: SemillasDeCultivos,
    private readonly modulosActivos: ModulosActivosDeLaCuenta,
    private readonly auditoria: Auditoria,
  ) {}

  async ejecutar(operador: Operador): Promise<void> {
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const conGanado = (await this.modulosActivos.activosPara(operador.cuentaId)).has('ganaderia');
    if (await this.semillas.reclamar('rubros')) await this.sembrarRubros(empresaId, conGanado);
    if (await this.semillas.reclamar('destinos')) await this.sembrarDestinos(empresaId, conGanado);
    if (await this.semillas.reclamar('cultivos')) await this.sembrarCultivos(empresaId);
    if (conGanado && (await this.semillas.reclamar('ganado'))) await this.activarDeGanado();
  }

  private async activarDeGanado(): Promise<void> {
    const activados = await this.semillas.activarDeGanado(CATALOGOS_DE_GANADO);
    for (const { recurso, registroId, anterior } of activados) {
      await this.auditoria.registrar({ recurso, registroId, accion: 'reactivar', anterior });
    }
    const destinos = activados.filter(({ recurso }) => recurso === 'cultivos.destinos').map(({ nombre }) => nombre);
    const enOrden = CATALOGOS_DE_GANADO.destinos.filter((nombre) => destinos.includes(nombre));
    if (enOrden.length > 0) await this.semillas.dejarAviso(enOrden);
  }

  private async sembrarRubros(empresaId: EmpresaId, conGanado: boolean): Promise<void> {
    const rubros = RUBROS_INICIALES.map((nombre, orden) => {
      const activo = naceActivo(nombre, CATALOGOS_DE_GANADO.rubros, conGanado);
      return Rubro.crear(empresaId, { nombre, orden: orden + 1, activo });
    });
    await this.semillas.sembrarRubros(rubros, this.tiposDeLabor(rubros, { empresaId, conGanado }));
  }

  private tiposDeLabor(
    rubros: readonly Rubro[],
    { empresaId, conGanado }: { empresaId: EmpresaId; conGanado: boolean },
  ): TipoDeLabor[] {
    const porNombre = new Map(rubros.map((rubro) => [rubro.instantanea().nombre, rubro.id.valor]));
    return TIPOS_DE_LABOR_INICIALES.map(({ rubro, ...tipo }) =>
      TipoDeLabor.crear(empresaId, {
        aplicaInsumos: false,
        esCosecha: false,
        esTransformacion: false,
        ...tipo,
        rubroId: porNombre.get(rubro)!,
        activo: naceActivo(tipo.nombre, CATALOGOS_DE_GANADO.tiposDeLabor, conGanado),
      }),
    );
  }

  private async sembrarDestinos(empresaId: EmpresaId, conGanado: boolean): Promise<void> {
    const destinos = DESTINOS_INICIALES.map((nombre) => {
      const activo = naceActivo(nombre, CATALOGOS_DE_GANADO.destinos, conGanado);
      return Destino.crear(empresaId, { nombre, activo });
    });
    await this.semillas.sembrarDestinos(destinos);
  }

  private async sembrarCultivos(empresaId: EmpresaId): Promise<void> {
    const cultivos = CULTIVOS_INICIALES.map((inicial) => Cultivo.crear(empresaId, datosDeCultivoInicial(inicial)));
    await this.semillas.sembrarCultivos(cultivos);
  }
}
