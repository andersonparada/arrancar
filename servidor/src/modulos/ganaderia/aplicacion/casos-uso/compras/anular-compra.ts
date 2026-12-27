import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Animal } from '../../../dominio/animal.js';
import { AltaConEventos } from '../../../dominio/errores-de-salidas.js';
import { CompraDeGanadoAnulada } from '../../../dominio/eventos-de-salidas.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { FichaDeCompraDto, SolicitudDeAnulacion } from '../../dto/compra.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { publicarAltaAnuladaDeParto } from '../animales/eventos-de-animales.js';
import { animalConHistoria } from '../animales/historia-del-animal.js';
import { compraExistente, type DependenciasDeCompras } from './dependencias-de-compras.js';
import { retirarCabezas } from './cabezas-de-la-compra.js';
import { publicarCompra } from './eventos-de-compras.js';
import { fichaDeCompra, fichaDeCompraParaElOperador } from './fichas-de-compras.js';

interface Anulacion {
  compraId: string;
  solicitud: SolicitudDeAnulacion;
}

export class AnularCompra {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /**
   * Anula una compra registrada por error: elimina a sus animales (solo si no tienen historia más allá de sus pesajes ni
   * baja) y borra sus líneas del libro, así el documento del libro queda libre. Queda en la auditoría la compra con sus
   * animales y sus líneas (`anular`, recurso permanente) y, además, una entrada `eliminar` por animal bajo
   * `ganaderia.animales` y otra por cada pesaje que se va con él bajo `ganaderia.pesajes`. Todo en la misma transacción.
   * @throws RecursoNoEncontrado si la compra no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la compra cae dentro del cierre de Ganadería.
   * @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve.
   * @throws AltaConEventos si algún animal ya tiene historia, baja o no se ve.
   * @throws SaldoDeLoteInsuficiente si de las cabezas que metió a un lote ya salieron: dice qué anular antes.
   */
  ejecutar(operador: Operador, { compraId, solicitud }: Anulacion): Promise<FichaDeCompraDto> {
    const { unidadDeTrabajo, repositorio, hato, lineas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const compra = await compraExistente(repositorio, compraId);
      const anterior = await fichaDeCompra(this.dependencias, compraId);
      await hato.cierre.exigirAbierto(anterior.fecha);
      compra.anular({ por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo });
      const animales = await this.animalesSinHistoria(anterior);
      await retirarCabezas(this.dependencias, compra);
      await repositorio.guardar(compra);
      await lineas.quitarTodas(compraId);
      const fichas = await this.eliminar(operador, { compraId, animales });
      const { motivoDeAnulacion: motivo } = compra.instantanea();
      await hato.auditoria.registrar({
        recurso: 'ganaderia.compras',
        registroId: compraId,
        accion: 'anular',
        anterior: { ...anterior, animales: fichas },
        motivo,
      });
      const sinLineas = await consultas.lineas(compraId);
      await publicarCompra(this.dependencias, operador, { compra, evento: CompraDeGanadoAnulada, lineas: sinLineas });
      return fichaDeCompraParaElOperador(this.dependencias, operador, compraId);
    });
  }

  /** Todos los animales de la compra deben verse, seguir en el hato y no tener historia: borrarlos destruiría existencias. */
  private async animalesSinHistoria(compra: FichaDeCompraDto): Promise<Animal[]> {
    const { hato } = this.dependencias;
    // La compra de cabezas de lotes no dio de alta a ningún animal.
    if ((compra.lineasDeLote?.length ?? 0) > 0) return [];
    if (compra.animales.length !== compra.cabezas)
      throw new AltaConEventos('Algún animal de la compra no está a su alcance: no se puede anular la compra.');
    const animales: Animal[] = [];
    for (const { id } of compra.animales) {
      const animal = await animalExistente(hato.repositorio, id);
      if (animal.instantanea().estado !== 'en_hato' || (await animalConHistoria(hato, animal, { conPesajes: false })))
        throw new AltaConEventos(
          'Un animal de la compra ya tiene historia o salió del hato: no se puede anular la compra.',
        );
      animales.push(animal);
    }
    return animales;
  }

  private async eliminar(
    operador: Operador,
    { compraId, animales }: { compraId: string; animales: Animal[] },
  ): Promise<FichaDeAnimalDto[]> {
    const { hato } = this.dependencias;
    const fichas: FichaDeAnimalDto[] = [];
    for (const animal of animales) {
      const id = animal.id.valor;
      const ficha = await hato.consultas.ficha(id);
      await this.auditarPesajes(id);
      await hato.repositorio.eliminar(animal);
      await hato.auditoria.registrar({
        recurso: 'ganaderia.animales',
        registroId: id,
        accion: 'eliminar',
        anterior: ficha,
      });
      await publicarAltaAnuladaDeParto(hato, operador, { ficha, compraId });
      fichas.push(ficha);
    }
    return fichas;
  }

  /** Los pesajes del animal se borran con él (en cascada): cada uno queda en la auditoría con cómo estaba. */
  private async auditarPesajes(animalId: string): Promise<void> {
    const { hato, pesajes } = this.dependencias;
    for (const pesaje of await pesajes.delAnimal(animalId))
      await hato.auditoria.registrar({
        recurso: 'ganaderia.pesajes',
        registroId: pesaje.id,
        accion: 'eliminar',
        anterior: pesaje,
      });
  }
}
