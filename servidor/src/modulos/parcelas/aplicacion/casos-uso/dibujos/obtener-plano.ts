import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelPlano } from '../../../dominio/dibujo/avisos-del-plano.js';
import { simplificarGeometria } from '../../../dominio/dibujo/simplificar-geometria.js';
import { seCamino } from '../../../dominio/dibujo/dibujo.js';
import type { ParcelaDto } from '../../dto/parcela.dto.js';
import type { ParcelaDelPlano, PlanoDeLocalidadDto } from '../../dto/plano.dto.js';
import type { DibujoDelPlano } from '../../puertos/dibujos.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

const enElPlano = (parcela: ParcelaDto, { dibujo, usoVigente }: DibujoDelPlano): ParcelaDelPlano => ({
  parcelaId: parcela.id,
  madreId: parcela.parcelaMadreId,
  nivel: parcela.nivel,
  codigo: parcela.codigo,
  nombre: parcela.nombre,
  tipoNombre: parcela.tipoNombre,
  usoVigente,
  caminada: seCamino(dibujo.metodo),
  areaCalculadaM2: dibujo.areaCalculadaM2,
  margenM2: dibujo.margenM2,
  geometria: simplificarGeometria(dibujo.geometria),
});

type Dibujada = { parcela: ParcelaDto } & DibujoDelPlano;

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

  /** La geometría se simplifica y compara ya fuera de la transacción: no la deja abierta mientras calcula. */
  async ejecutar(operador: Operador, localidadId: string): Promise<PlanoDeLocalidadDto> {
    const { dibujadas, sinDibujo } = await this.leer(operador, localidadId);
    return {
      parcelas: dibujadas.map(({ parcela, ...hallado }) => enElPlano(parcela, hallado)),
      sinDibujo,
      ...avisosDe(dibujadas),
    };
  }

  private leer(operador: Operador, localidadId: string) {
    const { unidadDeTrabajo, consultas, dibujos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const parcelas = await consultas.listar({ localidadId, soloActivas: true });
      const porParcela = new Map((await dibujos.delPlano(localidadId)).map((d) => [d.dibujo.parcelaId, d]));
      const dibujadas: Dibujada[] = parcelas.flatMap((parcela) => {
        const hallado = porParcela.get(parcela.id);
        return hallado ? [{ parcela, ...hallado }] : [];
      });
      const sinDibujo = parcelas
        .filter(({ id }) => !porParcela.has(id))
        .map(({ id, codigo, nombre }) => ({ parcelaId: id, codigo, nombre }));
      return { dibujadas, sinDibujo };
    });
  }
}
