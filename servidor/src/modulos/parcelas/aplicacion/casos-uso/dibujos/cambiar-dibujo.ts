import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Dibujo } from '../../../dominio/dibujo/dibujo.js';
import { DibujoUsadoEnMedicion } from '../../../dominio/dibujo/errores-de-dibujo.js';
import type { DibujosDeParcelaDto } from '../../dto/dibujo.dto.js';
import { parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { dibujosDeParcela, RECURSO_DE_DIBUJOS } from './dibujos-de-parcela.js';

/** La parcela bloqueada antes que el dibujo, en el mismo orden que al registrar. */
async function dibujoBloqueado(dependencias: DependenciasDeParcelas, dibujoId: string): Promise<Dibujo> {
  const { dibujos, repositorio } = dependencias;
  const { parcelaId } = await dibujos.obtener(dibujoId);
  await parcelaExistente(repositorio, parcelaId);
  const dibujo = await dibujos.buscarBloqueando(Identificador.desde(dibujoId));
  if (!dibujo) throw new RecursoNoEncontrado('El dibujo');
  return dibujo;
}

export class MostrarDibujoEnElPlano {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /** @throws RecursoNoEncontrado; DibujoYaAnulado. */
  ejecutar(operador: Operador, dibujoId: string): Promise<DibujosDeParcelaDto> {
    const { unidadDeTrabajo, dibujos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const dibujo = await dibujoBloqueado(this.dependencias, dibujoId);
      dibujo.ponerEnElPlano();
      const { parcelaId } = dibujo.instantanea();
      await dibujos.quitarDelPlano(parcelaId);
      await dibujos.guardar(dibujo);
      return dibujosDeParcela(this.dependencias, operador, parcelaId);
    });
  }
}

export class AnularDibujo {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /** La fila queda, con su motivo; la auditoría la guarda sin la geometría. */
  ejecutar(operador: Operador, { dibujoId, motivo }: { dibujoId: string; motivo: string }) {
    const { unidadDeTrabajo, dibujos, auditoria, consultasDeMediciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async (): Promise<DibujosDeParcelaDto> => {
      const dibujo = await dibujoBloqueado(this.dependencias, dibujoId);
      const { geometria, ...anterior } = await dibujos.obtener(dibujoId);
      const mediciones = await consultasDeMediciones.listar(anterior.parcelaId);
      if (mediciones.some((una) => una.dibujoId === dibujoId && una.estado === 'vigente')) {
        throw new DibujoUsadoEnMedicion();
      }
      dibujo.anular({ motivo, usuarioId: operador.usuarioId, cuando: new Date() });
      await dibujos.guardar(dibujo);
      await auditoria.registrar({
        recurso: RECURSO_DE_DIBUJOS,
        registroId: dibujoId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return dibujosDeParcela(this.dependencias, operador, anterior.parcelaId);
    });
  }
}
