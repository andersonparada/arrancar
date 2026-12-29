import { DibujosEnMemoria } from './dobles-de-dibujos.js';
import { DocumentosEnMemoria } from '../../core/compartido/pruebas/documentos-en-memoria.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { PublicadorEventosEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { UsoDto } from '../aplicacion/dto/uso.dto.js';
import type { ConsultasUsos, RepositorioUsos } from '../aplicacion/puertos/usos.js';
import { avisosDeLaLinea } from '../dominio/avisos-de-uso.js';
import type { Uso, UsoId } from '../dominio/uso.js';
import type { LecturaDelArbolDeSuperficie } from '../aplicacion/puertos/superficie-cultivable.js';
import type { NodoDeSuperficie } from '../dominio/superficie-cultivable.js';

/** Guarda los períodos de uso en memoria y responde tanto de repositorio como de consultas. */
export class UsosEnMemoria implements RepositorioUsos, ConsultasUsos {
  readonly registros = new Map<string, Uso>();

  async buscar(id: UsoId): Promise<Uso | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(uso: Uso): Promise<void> {
    this.registros.set(uso.id.valor, uso);
  }

  async guardar(uso: Uso): Promise<void> {
    this.registros.set(uso.id.valor, uso);
  }

  async eliminar(uso: Uso): Promise<void> {
    this.registros.delete(uso.id.valor);
  }

  async listar(parcelaId: string): Promise<UsoDto[]> {
    const propios = [...this.registros.values()]
      .map((uso) => uso.instantanea())
      .filter((uso) => uso.parcelaId === parcelaId);
    const avisos = avisosDeLaLinea(propios.map((uso) => ({ ...uso, id: uso.id.valor })));
    return propios
      .map(({ id, empresaId, ...datos }) => ({ ...datos, id: id.valor, avisos: avisos.get(id.valor) ?? [] }))
      .sort((a, b) => b.desde.localeCompare(a.desde));
  }

  async obtener(usoId: string): Promise<UsoDto> {
    const uso = this.registros.get(usoId);
    if (!uso) throw new RecursoNoEncontrado('El período de uso');
    return (await this.listar(uso.instantanea().parcelaId)).find(({ id }) => id === usoId)!;
  }

  async enFecha(parcelaId: string, fecha: string): Promise<UsoDto | null> {
    const usos = await this.listar(parcelaId);
    return usos.find((uso) => uso.desde <= fecha && (uso.hasta === null || uso.hasta >= fecha)) ?? null;
  }

  async delContrato(contratoId: string): Promise<UsoDto[]> {
    const parcelas = new Set(
      [...this.registros.values()].map((uso) => uso.instantanea()).filter((uso) => uso.contratoId === contratoId),
    );
    const listas = await Promise.all([...parcelas].map((uso) => this.listar(uso.parcelaId)));
    return listas.flat().filter((uso) => uso.contratoId === contratoId);
  }

  async hay(parcelaId: string): Promise<boolean> {
    return (await this.listar(parcelaId)).length > 0;
  }
}

/** El árbol de superficie de la finca tal como lo dé cada prueba. */
export class ArbolDeSuperficieFijo implements LecturaDelArbolDeSuperficie {
  nodos: NodoDeSuperficie[] = [];

  async enFecha(): Promise<NodoDeSuperficie[]> {
    return this.nodos;
  }
}

/** Lo que los casos de uso de las parcelas necesitan de los usos, los eventos, los documentos y los dibujos. */
export function usosYEventosEnMemoria() {
  const usos = new UsosEnMemoria();
  return {
    usos,
    consultasDeUsos: usos,
    dibujos: new DibujosEnMemoria(),
    publicadorDeEventos: new PublicadorEventosEnMemoria(),
    documentos: new DocumentosEnMemoria(),
    arbolDeSuperficie: new ArbolDeSuperficieFijo(),
  };
}
