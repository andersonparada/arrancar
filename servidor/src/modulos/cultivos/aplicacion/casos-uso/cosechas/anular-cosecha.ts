import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { Cosecha } from '../../../dominio/cosecha.js';
import { CosechaAnulada } from '../../../dominio/eventos-de-cosechas.js';
import type { CosechaDto, VistaDeCosechas } from '../../dto/cosecha.dto.js';
import { datosDeEventoDeCosecha, filaDeCosecha, tiposDeInventarioDe } from './datos-de-cosecha-para-otros.js';
import { cicloParaAnularCosecha, type DependenciasDeCosechas } from './dependencias-de-cosechas.js';
import { cosechaParaVer } from './recortar-cosecha.js';

export class AnularCosecha {
  constructor(private readonly dependencias: DependenciasDeCosechas) {}

  /**
   * Anula la cosecha: pide a Inventarios anular su entrada (si lo cosechado ya salió, rechaza), le devuelve su costo al
   * ciclo con la fila contraria del auxiliar (no borra nada), anuncia la anulación y deja en la auditoría la cosecha
   * como estaba, con sus costos aunque quien anula no vea costos.
   * @throws RecursoNoEncontrado si la cosecha no existe o el operador no la ve.
   * @throws CosechaDeCicloCerrado si el ciclo está cerrado o anulado (salvo un subproducto recibido tras el cierre).
   * @throws CosechaYaAnulada si ya estaba anulada.
   * @throws CosechaInvalida si falta el motivo.
   * @throws ExistenciaNegativa, MesCerrado… los que responde Inventarios; nada queda a medias.
   */
  ejecutar(
    operador: Operador,
    entrada: { cosechaId: string; motivo: string; vista: VistaDeCosechas },
  ): Promise<CosechaDto> {
    const { unidadDeTrabajo, repositorio, ciclos, consultas, reloj, inventario } = this.dependencias;
    const { cosechaId, motivo, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cosecha = await repositorio.buscarBloqueando(Identificador.desde(cosechaId));
      if (!cosecha) throw new RecursoNoEncontrado('La cosecha');
      const ciclo = await cicloParaAnularCosecha(ciclos, cosecha.instantanea());
      const anterior = await consultas.obtener(cosechaId);
      const hoy = await reloj.hoy(operador);
      cosecha.anular({ fecha: hoy, motivo });
      await inventario.anular(operador, { cosechaId, motivo: motivo.trim() });
      await repositorio.guardarAnulacion(cosecha);
      await this.revertirCosto(operador, { ciclo, cosecha, fecha: hoy });
      await this.auditar(anterior, motivo.trim());
      return cosechaParaVer(await consultas.obtener(cosechaId), vista);
    });
  }

  private auditar(anterior: CosechaDto, motivo: string): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'cultivos.cosechas',
      registroId: anterior.id,
      accion: 'anular',
      anterior,
      motivo,
    });
  }

  /** La fila contraria del auxiliar (si la cosecha había entrado al costo) y el aviso a los demás módulos. */
  private async revertirCosto(
    operador: Operador,
    entrada: { ciclo: Ciclo; cosecha: Cosecha; fecha: string },
  ): Promise<void> {
    const { auxiliar, referencias, publicadorDeEventos } = this.dependencias;
    const { ciclo, cosecha, fecha } = entrada;
    const { valuacion } = cosecha.instantanea();
    const monto = cosecha.costoTotalCentavos;
    if (valuacion === 'costo' && monto > 0)
      await auxiliar.agregar(filaDeCosecha(cosecha, { fecha, montoCentavos: monto, esReversa: true }));
    const productos = await referencias.productosDelCultivo(ciclo.instantanea().cultivoId);
    const tiposDeInventario = tiposDeInventarioDe(productos);
    const datos = datosDeEventoDeCosecha({ empresaId: operador.empresaId, ciclo, cosecha, fecha, tiposDeInventario });
    await publicadorDeEventos.publicar([new CosechaAnulada(datos)]);
  }
}
