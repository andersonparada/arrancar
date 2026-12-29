import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelPlano } from '../../../dominio/dibujo/avisos-del-plano.js';
import { seCamino } from '../../../dominio/dibujo/dibujo.js';
import { PlanoDemasiadoGrande } from '../../../dominio/dibujo/errores-de-dibujo.js';
import { PARCELAS_POR_PLANO, recortarForma, verticesPorFigura } from '../../../dominio/dibujo/forma-del-plano.js';
import type { ParcelaDto } from '../../dto/parcela.dto.js';
import type { ParcelaDelPlano, PlanoDeLocalidadDto } from '../../dto/plano.dto.js';
import type { DibujoDelPlano } from '../../puertos/dibujos.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

type Dibujada = { parcela: ParcelaDto; dibujo: DibujoDelPlano };

const enElPlano = ({ parcela, dibujo }: Dibujada): ParcelaDelPlano => ({
  parcelaId: parcela.id,
  madreId: parcela.parcelaMadreId,
  nivel: parcela.nivel,
  codigo: parcela.codigo,
  nombre: parcela.nombre,
  tipoNombre: parcela.tipoNombre,
  usoVigente: dibujo.usoVigente,
  caminada: seCamino(dibujo.metodo),
  areaCalculadaM2: dibujo.areaCalculadaM2,
  margenM2: dibujo.margenM2,
  geometria: dibujo.geometria,
});

/** Con muchas parcelas, cada una se dibuja y se compara con menos vértices: el total de la finca tiene tope. */
function repartirVertices(dibujadas: Dibujada[]): Dibujada[] {
  const tope = verticesPorFigura(dibujadas.length);
  return dibujadas.map(({ parcela, dibujo }) => ({
    parcela,
    dibujo: { ...dibujo, geometria: recortarForma(dibujo.geometria, tope) },
  }));
}

function avisosDe(dibujadas: Dibujada[]) {
  return avisosDelPlano(
    dibujadas.map(({ parcela, dibujo }) => ({
      parcelaId: parcela.id,
      madreId: parcela.parcelaMadreId,
      codigo: parcela.codigo,
      precisionM: dibujo.precisionTipicaM === null ? null : Number(dibujo.precisionTipicaM),
      geometria: dibujo.geometria,
    })),
  );
}

/** Toda la finca: el dibujo elegido de cada parcela activa que el operador ve, y las que faltan de dibujar. */
export class ObtenerPlano {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /**
   * Solo lee las formas ya simplificadas y las compara fuera de la transacción.
   * @throws PlanoDemasiadoGrande con más parcelas activas de las que se dibujan de una vez.
   */
  async ejecutar(operador: Operador, localidadId: string): Promise<PlanoDeLocalidadDto> {
    const { dibujadas, sinDibujo } = await this.leer(operador, localidadId);
    const acotadas = repartirVertices(dibujadas);
    return { parcelas: acotadas.map(enElPlano), sinDibujo, ...avisosDe(acotadas) };
  }

  private leer(operador: Operador, localidadId: string) {
    const { unidadDeTrabajo, consultas, dibujos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Se cuentan antes de traerlas.
      const cantidad = await consultas.contarActivasDe(localidadId);
      if (cantidad > PARCELAS_POR_PLANO) throw new PlanoDemasiadoGrande(cantidad, PARCELAS_POR_PLANO);
      const parcelas = await consultas.listar({ localidadId, soloActivas: true });
      const porParcela = new Map((await dibujos.delPlano(localidadId)).map((d) => [d.parcelaId, d]));
      const dibujadas: Dibujada[] = parcelas.flatMap((parcela) => {
        const dibujo = porParcela.get(parcela.id);
        return dibujo ? [{ parcela, dibujo }] : [];
      });
      const sinDibujo = parcelas
        .filter(({ id }) => !porParcela.has(id))
        .map(({ id, codigo, nombre }) => ({ parcelaId: id, codigo, nombre }));
      return { dibujadas, sinDibujo };
    });
  }
}
